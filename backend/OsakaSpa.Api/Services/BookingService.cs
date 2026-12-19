using System.Collections.Concurrent;
using System.Data;
using System.Globalization;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

public class BookingService(OsakaDbContext db, TimeProvider clock, OrderNotificationHub hub, EmailService emailService)
{
    // In-process serialization lock used alongside SQL Server sp_getapplock (and as primary lock for non-SQL-Server test DBs).
    private static readonly ConcurrentDictionary<string, SemaphoreSlim> SlotLocks = new();

    public async Task<SlotsResponseDto?> GetSlotsAsync(
        string branchId,
        string date,
        string? serviceId,
        int people,
        CancellationToken ct = default)
    {
        var branch = await db.Branches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == branchId, ct);
        if (branch is null) return null;

        var treatment = string.IsNullOrWhiteSpace(serviceId)
            ? null
            : await db.Treatments.AsNoTracking().FirstOrDefaultAsync(t => t.Id == serviceId, ct);

        var duration = treatment is { Duration: > 0 } ? treatment.Duration : BookingLogic.DefaultDuration;
        var nowLocal = BookingLogic.NowVietnam(clock);

        var sameDay = await db.Bookings.AsNoTracking()
            .Where(b => b.BranchId == branchId && b.Date == date && b.Status != "cancelled")
            .ToListAsync(ct);

        var slots = BookingLogic.GetSlots(date, branch.Capacity, duration, Math.Max(1, people), nowLocal, sameDay);
        string? nextDate = null;

        if (!slots.Any(s => s.Available))
        {
            var today = DateOnly.FromDateTime(nowLocal);
            var startIso = today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var endIso = today.AddDays(14).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

            var upcoming = await db.Bookings.AsNoTracking()
                .Where(b => b.BranchId == branchId && b.Status != "cancelled"
                            && string.Compare(b.Date, startIso) >= 0 && string.Compare(b.Date, endIso) <= 0)
                .ToListAsync(ct);

            var byDate = upcoming.GroupBy(b => b.Date).ToDictionary(g => g.Key, g => g.ToList());
            nextDate = BookingLogic.FirstAvailableDate(branch.Capacity, duration, Math.Max(1, people), nowLocal, byDate);
        }

        return new SlotsResponseDto(slots, nextDate);
    }

    public async Task<CreateBookingResponse> CreateBookingAsync(CreateBookingRequest req, CancellationToken ct = default)
    {
        var lockKey = $"osaka:slot:{req.BranchId}:{req.Date}";
        var sem = SlotLocks.GetOrAdd(lockKey, _ => new SemaphoreSlim(1, 1));
        await sem.WaitAsync(ct);

        try
        {
            var isSqlServer = db.Database.IsSqlServer();
            var isPostgres = db.Database.IsNpgsql();
            await using var tx = await db.Database.BeginTransactionAsync(
                isSqlServer || isPostgres ? IsolationLevel.ReadCommitted : IsolationLevel.Serializable, ct);

            // Acquire an exclusive transaction-scoped lock per (branch, date)
            // so even multiple web instances cannot overbook the same branch/time slot.
            if (isSqlServer)
            {
                var pResource = new SqlParameter("@Resource", lockKey);
                var pResult = new SqlParameter("@Result", SqlDbType.Int) { Direction = ParameterDirection.Output };
                await db.Database.ExecuteSqlRawAsync(
                    "EXEC @Result = sp_getapplock @Resource = @Resource, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 5000",
                    [pResult, pResource], ct);

                if (pResult.Value is int code && code < 0)
                {
                    await tx.RollbackAsync(ct);
                    return new CreateBookingResponse(null, new Dictionary<string, string>
                    {
                        ["time"] = "Hệ thống đang xử lý nhiều đặt lịch cùng lúc, vui lòng thử lại."
                    });
                }
            }
            else if (isPostgres)
            {
                await db.Database.ExecuteSqlAsync(
                    $"SELECT pg_advisory_xact_lock(hashtext({lockKey}))", ct);
            }

            var branch = await db.Branches.AsNoTracking().FirstOrDefaultAsync(b => b.Id == req.BranchId, ct);
            var treatment = await db.Treatments.AsNoTracking().FirstOrDefaultAsync(t => t.Id == req.ServiceId, ct);
            var nowLocal = BookingLogic.NowVietnam(clock);

            var sameDay = await db.Bookings.AsNoTracking()
                .Where(b => b.BranchId == req.BranchId && b.Date == req.Date && b.Status != "cancelled")
                .ToListAsync(ct);

            var errors = BookingLogic.ValidateBooking(req, branch, treatment, nowLocal, sameDay);
            if (errors.Count > 0)
            {
                await tx.RollbackAsync(ct);
                return new CreateBookingResponse(null, errors);
            }

            var prefix = $"OSK-{nowLocal:yyMMdd}-";
            var existingIds = await db.Bookings.AsNoTracking()
                .Where(b => b.Id.StartsWith(prefix))
                .Select(b => b.Id)
                .ToListAsync(ct);

            var (_, _, total, _) = BookingLogic.CalcTotal(treatment!.Price, req.People);
            var entity = new BookingEntity
            {
                Id = BookingLogic.GenerateBookingId(nowLocal, existingIds.ToHashSet()),
                Name = BookingLogic.CleanName(req.Name),
                Phone = BookingLogic.NormalizePhone(req.Phone),
                Email = string.IsNullOrWhiteSpace(req.Email) ? null : req.Email.Trim(),
                People = req.People,
                BranchId = branch!.Id,
                ServiceId = treatment.Id,
                Date = req.Date,
                Time = (req.Time ?? "").Trim(),
                Duration = treatment.Duration > 0 ? treatment.Duration : BookingLogic.DefaultDuration,
                Note = string.IsNullOrWhiteSpace(req.Note) ? null : req.Note.Trim(),
                Total = total,
                Status = "pending",
                CreatedAt = clock.GetUtcNow(),
            };

            db.Bookings.Add(entity);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);

            var dto = entity.ToDto();
            hub.Publish(new OrderStreamEvent("booking.created", dto.BranchId, dto, null, clock.GetUtcNow().ToString("O")));
            emailService.QueueNewBookingNotifications(dto.Id);

            return new CreateBookingResponse(dto, new Dictionary<string, string>());
        }
        finally
        {
            sem.Release();
        }
    }

    public async Task<List<BookingDto>> LookupAsync(string query, CancellationToken ct = default)
    {
        var q = (query ?? "").Trim().ToUpperInvariant();
        if (q.Length == 0) return [];
        var phone = BookingLogic.NormalizePhone(query);

        var matches = await db.Bookings.AsNoTracking()
            .Where(b => b.Id == q || (phone.Length > 0 && b.Phone == phone))
            .OrderByDescending(b => b.Date)
            .ThenByDescending(b => b.Time)
            .ToListAsync(ct);

        return matches.Select(b => b.ToDto()).ToList();
    }

    public async Task<ActionResultDto> CancelAsync(string id, CancellationToken ct = default)
    {
        var booking = await db.Bookings.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (booking is null) return new ActionResultDto(false, "Không tìm thấy lịch hẹn");

        var nowLocal = BookingLogic.NowVietnam(clock);
        if (!BookingLogic.CanCancel(booking, nowLocal))
        {
            return new ActionResultDto(false, "Chỉ có thể hủy lịch trước giờ hẹn ít nhất 2 tiếng. Vui lòng gọi hotline để được hỗ trợ.");
        }

        booking.Status = "cancelled";
        await db.SaveChangesAsync(ct);
        var dto = booking.ToDto();
        hub.Publish(new OrderStreamEvent("booking.cancelled", dto.BranchId, dto, null, clock.GetUtcNow().ToString("O")));
        emailService.QueueBookingStatusNotification(dto.Id, "cancelled");
        return new ActionResultDto(true, "Đã hủy lịch hẹn thành công");
    }

    public async Task<CreateConsultationResponse> CreateConsultationAsync(CreateConsultationRequest req, CancellationToken ct = default)
    {
        var errors = new Dictionary<string, string>();
        if (string.IsNullOrWhiteSpace(req.Name)) errors["name"] = "Vui lòng nhập họ và tên";
        else if (!BookingLogic.IsValidName(req.Name)) errors["name"] = "Họ tên chỉ gồm chữ cái, từ 2–50 ký tự";
        if (string.IsNullOrWhiteSpace(req.Phone)) errors["phone"] = "Vui lòng nhập số điện thoại để Osaka Spa liên hệ";
        else if (!BookingLogic.IsValidPhone(req.Phone)) errors["phone"] = "Số điện thoại không hợp lệ (10 chữ số, VD: 0912 110 729)";
        if ((req.Message?.Length ?? 0) > 500) errors["message"] = "Nội dung tối đa 500 ký tự";
        if (errors.Count > 0) return new CreateConsultationResponse(null, errors);

        string? branchId = null;
        if (!string.IsNullOrWhiteSpace(req.BranchId))
        {
            var exists = await db.Branches.AsNoTracking().AnyAsync(b => b.Id == req.BranchId, ct);
            if (exists) branchId = req.BranchId;
        }

        var now = clock.GetUtcNow();
        var item = new ConsultationEntity
        {
            Id = $"TV-{now.ToUnixTimeMilliseconds():X}-{Random.Shared.Next(0x1000, 0xFFFF):X4}",
            Name = BookingLogic.CleanName(req.Name),
            Phone = BookingLogic.NormalizePhone(req.Phone),
            Topic = string.IsNullOrWhiteSpace(req.Topic) ? "Khác" : req.Topic.Trim(),
            BranchId = branchId,
            Message = string.IsNullOrWhiteSpace(req.Message) ? null : req.Message.Trim(),
            CreatedAt = now,
            Handled = false,
        };

        db.Consultations.Add(item);
        await db.SaveChangesAsync(ct);
        var dto = item.ToDto();
        hub.Publish(new OrderStreamEvent("consultation.created", dto.BranchId, null, dto, now.ToString("O")));
        return new CreateConsultationResponse(dto, new Dictionary<string, string>());
    }
}
