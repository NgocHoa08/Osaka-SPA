using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

public static partial class BookingLogic
{
    public const string OpenTime = "08:30";
    public const string CloseTime = "21:00";
    public const int SlotStep = 30;        // minutes between bookable start times
    public const int LeadTime = 60;        // must book at least 60' ahead on the same day
    public const int MaxDaysAhead = 60;
    public const int MaxPeople = 10;
    public const int CancelLimitMin = 120; // free cancellation up to 2h before
    public const int DefaultDuration = 60;

    public static readonly TimeZoneInfo VietnamTz = ResolveVietnamTz();

    private static TimeZoneInfo ResolveVietnamTz()
    {
        foreach (var id in new[] { "SE Asia Standard Time", "Asia/Ho_Chi_Minh" })
        {
            try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
            catch { /* try next */ }
        }
        return TimeZoneInfo.CreateCustomTimeZone("VN", TimeSpan.FromHours(7), "Vietnam", "Vietnam");
    }

    public static DateTime NowVietnam(TimeProvider? clock = null)
    {
        var utc = (clock ?? TimeProvider.System).GetUtcNow();
        return TimeZoneInfo.ConvertTimeFromUtc(utc.UtcDateTime, VietnamTz);
    }

    [GeneratedRegex(@"[\s.\-()]")]
    private static partial Regex PhoneStripRegex();

    [GeneratedRegex(@"^0(3|5|7|8|9)\d{8}$")]
    private static partial Regex VnPhoneRegex();

    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")]
    private static partial Regex EmailRegex();

    [GeneratedRegex(@"^[\p{L}\s.'-]+$")]
    private static partial Regex NameRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();

    /// <summary>Strip spaces/dots/dashes and convert +84 / 84 prefix to 0.</summary>
    public static string NormalizePhone(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "";
        var p = PhoneStripRegex().Replace(raw, "");
        if (p.StartsWith("+84", StringComparison.Ordinal)) p = "0" + p[3..];
        else if (p.StartsWith("84", StringComparison.Ordinal) && p.Length == 11) p = "0" + p[2..];
        return p;
    }

    public static bool IsValidPhone(string? raw) => VnPhoneRegex().IsMatch(NormalizePhone(raw));

    public static bool IsValidEmail(string? raw) => !string.IsNullOrWhiteSpace(raw) && EmailRegex().IsMatch(raw.Trim());

    public static bool IsValidName(string? raw)
    {
        var v = (raw ?? "").Trim();
        return v.Length >= 2 && v.Length <= 50 && NameRegex().IsMatch(v);
    }

    public static string CleanName(string raw) => MultiSpaceRegex().Replace(raw.Trim(), " ");

    public static int TimeToMinutes(string hhmm)
    {
        var parts = hhmm.Split(':');
        return int.Parse(parts[0], CultureInfo.InvariantCulture) * 60 + int.Parse(parts[1], CultureInfo.InvariantCulture);
    }

    public static string MinutesToTime(int minutes) => $"{minutes / 60:00}:{minutes % 60:00}";

    public static bool TryParseIsoDate(string? iso, out DateOnly date) =>
        DateOnly.TryParseExact(iso ?? "", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out date);

    /// <summary>
    /// Peak number of guests occupying the branch at any minute within [start, end).
    /// Cancelled bookings are ignored.
    /// </summary>
    public static int PeakOccupancy(IEnumerable<BookingEntity> sameDayBranchBookings, int start, int end)
    {
        var active = sameDayBranchBookings
            .Where(b => !string.Equals(b.Status, "cancelled", StringComparison.OrdinalIgnoreCase)
                        && !string.IsNullOrWhiteSpace(b.Time))
            .ToList();
        var points = new HashSet<int> { start };
        foreach (var b in active)
        {
            var bs = TimeToMinutes(b.Time);
            if (bs > start && bs < end) points.Add(bs);
        }

        var peak = 0;
        foreach (var p in points)
        {
            var load = 0;
            foreach (var b in active)
            {
                var bs = TimeToMinutes(b.Time);
                var be = bs + b.Duration;
                if (bs <= p && p < be) load += b.People;
            }
            if (load > peak) peak = load;
        }
        return peak;
    }

    public static List<SlotDto> GetSlots(
        string date,
        int branchCapacity,
        int duration,
        int people,
        DateTime nowLocal,
        IEnumerable<BookingEntity> sameDayBranchBookings)
    {
        var open = TimeToMinutes(OpenTime);
        var close = TimeToMinutes(CloseTime);
        var todayIso = nowLocal.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var isToday = string.Equals(date, todayIso, StringComparison.Ordinal);
        var nowMin = nowLocal.Hour * 60 + nowLocal.Minute;
        var sameDayList = sameDayBranchBookings.ToList();
        var party = Math.Max(1, people);

        var slots = new List<SlotDto>();
        for (var start = open; start + duration <= close; start += SlotStep)
        {
            var time = MinutesToTime(start);
            if (isToday && start < nowMin + LeadTime)
            {
                slots.Add(new SlotDto(time, false, 0, "Đã qua thời gian đặt"));
                continue;
            }

            var remaining = Math.Max(0, branchCapacity - PeakOccupancy(sameDayList, start, start + duration));
            var available = remaining >= party;
            string? reason = available ? null : remaining == 0 ? "Đã kín lịch" : $"Chỉ còn {remaining} chỗ";
            slots.Add(new SlotDto(time, available, remaining, reason));
        }

        return slots;
    }

    public static string? FirstAvailableDate(
        int branchCapacity,
        int duration,
        int people,
        DateTime nowLocal,
        IReadOnlyDictionary<string, List<BookingEntity>> bookingsByDate,
        int maxDays = 14)
    {
        var today = DateOnly.FromDateTime(nowLocal);
        for (var i = 0; i <= maxDays; i++)
        {
            var iso = today.AddDays(i).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            bookingsByDate.TryGetValue(iso, out var dayBookings);
            var slots = GetSlots(iso, branchCapacity, duration, people, nowLocal, dayBookings ?? []);
            if (slots.Any(s => s.Available)) return iso;
        }
        return null;
    }

    /// <summary>Group discount: 2-3 guests -5%, 4+ guests -10%, rounded to nearest 1,000 VND.</summary>
    public static (int Subtotal, int Discount, int Total, double Rate) CalcTotal(int unitPrice, int people)
    {
        if (unitPrice <= 0 || people < 1) return (0, 0, 0, 0);
        var subtotal = unitPrice * people;
        var rate = people >= 4 ? 0.10 : people >= 2 ? 0.05 : 0.0;
        var discount = (int)(Math.Round(subtotal * rate / 1000.0, MidpointRounding.AwayFromZero) * 1000);
        return (subtotal, discount, subtotal - discount, rate);
    }

    public static Dictionary<string, string> ValidateBooking(
        CreateBookingRequest req,
        BranchEntity? branch,
        TreatmentEntity? treatment,
        DateTime nowLocal,
        IEnumerable<BookingEntity> sameDayBranchBookings)
    {
        var e = new Dictionary<string, string>();

        if (string.IsNullOrWhiteSpace(req.Name)) e["name"] = "Vui lòng nhập họ và tên";
        else if (!IsValidName(req.Name)) e["name"] = "Họ tên chỉ gồm chữ cái, từ 2–50 ký tự";

        if (string.IsNullOrWhiteSpace(req.Phone)) e["phone"] = "Vui lòng nhập số điện thoại";
        else if (!IsValidPhone(req.Phone)) e["phone"] = "Số điện thoại không hợp lệ (VD: 0912 110 729)";

        if (!string.IsNullOrWhiteSpace(req.Email) && !IsValidEmail(req.Email))
            e["email"] = "Email không hợp lệ";

        if (req.People < 1 || req.People > MaxPeople)
            e["people"] = $"Số lượng từ 1 đến {MaxPeople} người";

        if (branch is null) e["branchId"] = "Vui lòng chọn cơ sở";
        if (treatment is null) e["serviceId"] = "Vui lòng chọn dịch vụ";

        if (string.IsNullOrWhiteSpace(req.Date))
            e["date"] = "Vui lòng chọn ngày";
        else if (!TryParseIsoDate(req.Date, out var parsedDate))
            e["date"] = "Ngày không hợp lệ";
        else
        {
            var today = DateOnly.FromDateTime(nowLocal);
            var diff = parsedDate.DayNumber - today.DayNumber;
            if (diff < 0) e["date"] = "Không thể đặt lịch cho ngày đã qua";
            else if (diff > MaxDaysAhead) e["date"] = $"Chỉ nhận đặt lịch trong vòng {MaxDaysAhead} ngày";
        }

        var timeClean = (req.Time ?? "").Trim();
        if (timeClean.Length > 0 && !e.ContainsKey("date") && !e.ContainsKey("branchId") && !e.ContainsKey("serviceId") && !e.ContainsKey("people"))
        {
            var effectiveDuration = treatment!.Duration > 0 ? treatment.Duration : DefaultDuration;
            var slots = GetSlots(req.Date, branch!.Capacity, effectiveDuration, req.People, nowLocal, sameDayBranchBookings);
            var slot = slots.FirstOrDefault(s => s.Time == timeClean);
            if (slot is null) e["time"] = "Giờ không hợp lệ";
            else if (!slot.Available) e["time"] = slot.Reason ?? "Khung giờ này đã kín";
        }

        if ((req.Note?.Length ?? 0) > 500)
            e["note"] = "Ghi chú tối đa 500 ký tự";

        return e;
    }

    public static int MinutesUntil(string dateIso, string? timeHhmm, DateTime nowLocal)
    {
        if (!TryParseIsoDate(dateIso, out var d)) return -1;
        var effectiveTime = string.IsNullOrWhiteSpace(timeHhmm) ? CloseTime : timeHhmm.Trim();
        var mins = TimeToMinutes(effectiveTime);
        var start = d.ToDateTime(TimeOnly.MinValue).AddMinutes(mins);
        return (int)Math.Round((start - nowLocal).TotalMinutes, MidpointRounding.AwayFromZero);
    }

    public static bool CanCancel(BookingEntity booking, DateTime nowLocal)
    {
        var active = booking.Status is "pending" or "confirmed";
        return active && MinutesUntil(booking.Date, booking.Time, nowLocal) >= CancelLimitMin;
    }

    public static string GenerateBookingId(DateTime nowLocal, ISet<string> taken)
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var ymd = nowLocal.ToString("yyMMdd", CultureInfo.InvariantCulture);
        Span<char> rand = stackalloc char[4];
        string id;
        do
        {
            for (var i = 0; i < 4; i++)
                rand[i] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
            id = $"OSK-{ymd}-{new string(rand)}";
        } while (taken.Contains(id));
        return id;
    }

    public static readonly HashSet<string> ValidStatuses = ["pending", "confirmed", "completed", "cancelled"];

    public static readonly Dictionary<string, string> StatusLabels = new()
    {
        ["pending"] = "Chờ xác nhận",
        ["confirmed"] = "Đã xác nhận",
        ["completed"] = "Hoàn thành",
        ["cancelled"] = "Đã hủy",
    };

    public static string BuildBookingsCsv(IEnumerable<BookingEntity> bookings, IReadOnlyDictionary<string, string> branchNames, IReadOnlyDictionary<string, string> treatmentNames)
    {
        static string Q(object? v) => $"\"{Convert.ToString(v, CultureInfo.InvariantCulture)?.Replace("\"", "\"\"") ?? ""}\"";
        var sb = new StringBuilder();
        sb.Append('\uFEFF'); // UTF-8 BOM for Excel Vietnamese support
        var headers = new[] { "Mã", "Khách hàng", "SĐT", "Email", "Số người", "Dịch vụ", "Cơ sở", "Ngày", "Giờ", "Tạm tính", "Trạng thái", "Ghi chú" };
        sb.AppendLine(string.Join(',', headers.Select(Q)));
        foreach (var b in bookings)
        {
            branchNames.TryGetValue(b.BranchId, out var bName);
            treatmentNames.TryGetValue(b.ServiceId, out var tName);
            StatusLabels.TryGetValue(b.Status, out var stLabel);
            var cols = new object?[]
            {
                b.Id, b.Name, b.Phone, b.Email, b.People, tName ?? b.ServiceId, bName ?? b.BranchId,
                b.Date, string.IsNullOrWhiteSpace(b.Time) ? "Linh hoạt" : b.Time,
                b.Total > 0 ? b.Total : "Liên hệ", stLabel ?? b.Status, b.Note
            };
            sb.AppendLine(string.Join(',', cols.Select(Q)));
        }
        return sb.ToString();
    }
}
