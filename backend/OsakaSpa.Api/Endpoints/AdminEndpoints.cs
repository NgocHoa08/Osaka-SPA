using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Api.Endpoints;

public static partial class AdminEndpoints
{
    private static readonly JsonSerializerOptions SseJsonOpts = new(JsonSerializerDefaults.Web);

    [GeneratedRegex(@"^[a-zA-Z0-9._-]{3,32}$")]
    private static partial Regex UsernameRegex();

    [GeneratedRegex(@"[^a-z0-9]+")]
    private static partial Regex NonSlugRegex();

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}$")]
    private static partial Regex IsoDateRegex();

    [GeneratedRegex(@"<\s*(script|style|object|embed|form|input|button|textarea|select|meta|link|base)\b[^>]*>[\s\S]*?<\s*/\s*\1\s*>", RegexOptions.IgnoreCase)]
    private static partial Regex DangerousBlockTagRegex();

    [GeneratedRegex(@"<\s*(script|style|object|embed|form|input|button|textarea|select|meta|link|base)\b[^>]*\/?>", RegexOptions.IgnoreCase)]
    private static partial Regex DangerousVoidTagRegex();

    [GeneratedRegex(@"<\s*iframe\b([^>]*)>[\s\S]*?<\s*/\s*iframe\s*>|<\s*iframe\b([^>]*)\/?>", RegexOptions.IgnoreCase)]
    private static partial Regex IframeTagRegex();

    [GeneratedRegex(@"\bsrc\s*=\s*(?:""([^""]*)""|'([^']*)'|([^\s>]+))", RegexOptions.IgnoreCase)]
    private static partial Regex SrcAttrRegex();

    [GeneratedRegex(@"\s+on[a-z]+\s*=\s*(?:""[^""]*""|'[^']*'|[^\s>]+)", RegexOptions.IgnoreCase)]
    private static partial Regex InlineEventAttrRegex();

    [GeneratedRegex(@"(\b(?:href|src)\s*=\s*[""']?)\s*(?:javascript|vbscript|data\s*:\s*text/html)\s*:", RegexOptions.IgnoreCase)]
    private static partial Regex DangerousUrlRegex();

    [GeneratedRegex(@"<[^>]+>")]
    private static partial Regex HtmlTagRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"<\s*(img|iframe)\b", RegexOptions.IgnoreCase)]
    private static partial Regex MediaTagRegex();

    private static readonly HashSet<string> ValidArticleCategories = new(StringComparer.Ordinal)
    {
        "Chăm sóc da",
        "Massage & trị liệu",
        "Gội đầu dưỡng sinh",
        "Sống khỏe",
    };

    private const string DefaultArticleImage = "/assets/figma/b6776fcb410ebdce.png";

    public static void MapAdminEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");

        auth.MapPost("/login", async (LoginRequest req, AuthService authService, CancellationToken ct) =>
        {
            var (res, error) = await authService.LoginAsync(req, ct);
            return res is null
                ? Results.Json(new { message = error ?? "Sai tên đăng nhập hoặc mật khẩu" }, statusCode: 401)
                : Results.Ok(res);
        });

        auth.MapGet("/me", async (ClaimsPrincipal user, OsakaDbContext db, CancellationToken ct) =>
        {
            var username = user.Identity?.Name ?? "";
            var entity = await db.AdminUsers.AsNoTracking().Include(u => u.Branch).FirstOrDefaultAsync(u => u.Username == username, ct);
            if (entity is null || !entity.IsActive)
                return Results.Unauthorized();

            return Results.Ok(new
            {
                username = entity.Username,
                displayName = entity.DisplayName,
                role = entity.Role,
                branchId = entity.BranchId,
                branchName = entity.Branch?.Name,
            });
        }).RequireAuthorization();

        auth.MapPost("/change-password", async (ChangePasswordRequest req, ClaimsPrincipal user, AuthService authService, CancellationToken ct) =>
        {
            var username = user.Identity?.Name ?? "";
            var (ok, message) = await authService.ChangePasswordAsync(username, req, ct);
            return ok ? Results.Ok(new ActionResultDto(true, message)) : Results.BadRequest(new ActionResultDto(false, message));
        }).RequireAuthorization();

        var admin = app.MapGroup("/api/admin").RequireAuthorization();

        // Real-time Server-Sent Events stream of incoming bookings & consultations (scoped by branch)
        admin.MapGet("/stream", async (HttpContext ctx, ClaimsPrincipal user, OsakaDbContext db, OrderNotificationHub hub, CancellationToken ct) =>
        {
            var username = user.Identity?.Name ?? "";
            var account = await db.AdminUsers.AsNoTracking().FirstOrDefaultAsync(u => u.Username == username, ct);
            if (account is null || !account.IsActive)
            {
                ctx.Response.StatusCode = 401;
                return;
            }

            var branchScope = account.Role == "SuperAdmin" ? null : account.BranchId;
            ctx.Response.Headers.ContentType = "text/event-stream; charset=utf-8";
            ctx.Response.Headers.CacheControl = "no-cache";
            ctx.Response.Headers["X-Accel-Buffering"] = "no";

            var (subId, reader) = hub.Subscribe(branchScope);
            try
            {
                await ctx.Response.WriteAsync($"event: connected\ndata: {JsonSerializer.Serialize(new { branchId = branchScope, role = account.Role }, SseJsonOpts)}\n\n", ct);
                await ctx.Response.Body.FlushAsync(ct);

                while (!ct.IsCancellationRequested)
                {
                    using var heartbeatCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
                    heartbeatCts.CancelAfter(TimeSpan.FromSeconds(20));

                    try
                    {
                        var evt = await reader.ReadAsync(heartbeatCts.Token);
                        var json = JsonSerializer.Serialize(evt, SseJsonOpts);
                        await ctx.Response.WriteAsync($"event: order\ndata: {json}\n\n", ct);
                        await ctx.Response.Body.FlushAsync(ct);
                    }
                    catch (OperationCanceledException) when (!ct.IsCancellationRequested)
                    {
                        await ctx.Response.WriteAsync(": ping\n\n", ct);
                        await ctx.Response.Body.FlushAsync(ct);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                /* client disconnected */
            }
            finally
            {
                hub.Unsubscribe(subId);
            }
        });

        admin.MapGet("/summary", async (ClaimsPrincipal user, OsakaDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var today = BookingLogic.NowVietnam(clock).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var bookingsQuery = db.Bookings.AsNoTracking().AsQueryable();
            var consultQuery = db.Consultations.AsNoTracking().AsQueryable();

            if (branchScope.BranchId is not null)
            {
                bookingsQuery = bookingsQuery.Where(b => b.BranchId == branchScope.BranchId);
                consultQuery = consultQuery.Where(c => c.BranchId == null || c.BranchId == branchScope.BranchId);
            }

            var bookings = await bookingsQuery.ToListAsync(ct);
            var unhandled = await consultQuery.CountAsync(c => !c.Handled, ct);

            return Results.Ok(new AdminSummaryDto(
                Total: bookings.Count,
                Today: bookings.Count(b => b.Date == today && b.Status != "cancelled"),
                Pending: bookings.Count(b => b.Status == "pending"),
                Confirmed: bookings.Count(b => b.Status == "confirmed"),
                Revenue: bookings.Where(b => b.Status is "confirmed" or "completed").Sum(b => b.Total),
                UnhandledConsultations: unhandled));
        });

        admin.MapGet("/bookings", async (
            string? status,
            string? branch,
            string? date,
            string? q,
            ClaimsPrincipal user,
            OsakaDbContext db,
            CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var effectiveBranch = branchScope.BranchId ?? branch;
            var list = await QueryBookingsAsync(db, status, effectiveBranch, date, q, ct);
            return Results.Ok(list.Select(b => b.ToDto()));
        });

        admin.MapPatch("/bookings/{id}/status", async (
            string id,
            UpdateStatusRequest req,
            ClaimsPrincipal user,
            OsakaDbContext db,
            OrderNotificationHub hub,
            EmailService emailService,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            if (!BookingLogic.ValidStatuses.Contains(req.Status))
                return Results.BadRequest(new { message = "Trạng thái không hợp lệ" });

            var booking = await db.Bookings.FirstOrDefaultAsync(b => b.Id == id, ct);
            if (booking is null) return Results.NotFound(new { message = "Không tìm thấy lịch hẹn" });

            if (branchScope.BranchId is not null && !string.Equals(booking.BranchId, branchScope.BranchId, StringComparison.OrdinalIgnoreCase))
                return Results.Json(new { message = "Bạn không có quyền xử lý đơn của cơ sở khác" }, statusCode: 403);

            booking.Status = req.Status;
            await db.SaveChangesAsync(ct);
            var dto = booking.ToDto();
            hub.Publish(new OrderStreamEvent("booking.updated", dto.BranchId, dto, null, clock.GetUtcNow().ToString("O")));
            emailService.QueueBookingStatusNotification(dto.Id, req.Status);
            return Results.Ok(dto);
        });

        admin.MapPost("/bookings/{id}/send-confirmation-email", async (
            string id,
            ClaimsPrincipal user,
            OsakaDbContext db,
            EmailService emailService,
            CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var booking = await db.Bookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id, ct);
            if (booking is null) return Results.NotFound(new { message = "Không tìm thấy lịch hẹn" });

            if (branchScope.BranchId is not null && !string.Equals(booking.BranchId, branchScope.BranchId, StringComparison.OrdinalIgnoreCase))
                return Results.Json(new { message = "Bạn không có quyền gửi email cho đơn của cơ sở khác" }, statusCode: 403);

            var result = await emailService.SendCustomerConfirmationNowAsync(id, ct);
            return result.Ok ? Results.Ok(result) : Results.BadRequest(result);
        });

        admin.MapGet("/email-logs", async (
            string? bookingId,
            ClaimsPrincipal user,
            OsakaDbContext db,
            CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var query = db.EmailLogs.AsNoTracking().AsQueryable();
            if (branchScope.BranchId is not null)
                query = query.Where(l => l.BranchId == branchScope.BranchId);
            if (!string.IsNullOrWhiteSpace(bookingId))
                query = query.Where(l => l.BookingId == bookingId.Trim());

            var list = await query.ToListAsync(ct);
            var ordered = list.OrderByDescending(l => l.CreatedAt).Take(100).Select(l => l.ToDto());
            return Results.Ok(ordered);
        });

        admin.MapGet("/bookings/export", async (
            string? status,
            string? branch,
            string? date,
            string? q,
            ClaimsPrincipal user,
            OsakaDbContext db,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var effectiveBranch = branchScope.BranchId ?? branch;
            var list = await QueryBookingsAsync(db, status, effectiveBranch, date, q, ct);
            var branchNames = await db.Branches.AsNoTracking().ToDictionaryAsync(x => x.Id, x => x.Name, ct);
            var treatmentNames = await db.Treatments.AsNoTracking().ToDictionaryAsync(x => x.Id, x => x.Name, ct);

            var csv = BookingLogic.BuildBookingsCsv(list, branchNames, treatmentNames);
            var today = BookingLogic.NowVietnam(clock).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var suffix = branchScope.BranchId is null ? "" : $"-{branchScope.BranchId}";
            return Results.File(Encoding.UTF8.GetBytes(csv), "text/csv; charset=utf-8", $"osaka-bookings{suffix}-{today}.csv");
        });

        admin.MapGet("/consultations", async (ClaimsPrincipal user, OsakaDbContext db, CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var query = db.Consultations.AsNoTracking().AsQueryable();
            if (branchScope.BranchId is not null)
                query = query.Where(c => c.BranchId == null || c.BranchId == branchScope.BranchId);

            var list = await query.ToListAsync(ct);
            return Results.Ok(list.OrderByDescending(c => c.CreatedAt).Select(c => c.ToDto()));
        });

        admin.MapPatch("/consultations/{id}/handled", async (string id, UpdateHandledRequest req, ClaimsPrincipal user, OsakaDbContext db, CancellationToken ct) =>
        {
            var branchScope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (branchScope.Unauthorized) return Results.Unauthorized();

            var item = await db.Consultations.FirstOrDefaultAsync(c => c.Id == id, ct);
            if (item is null) return Results.NotFound(new { message = "Không tìm thấy yêu cầu tư vấn" });

            if (branchScope.BranchId is not null && item.BranchId is not null && item.BranchId != branchScope.BranchId)
                return Results.Json(new { message = "Bạn không có quyền xử lý tư vấn của cơ sở khác" }, statusCode: 403);

            item.Handled = req.Handled;
            await db.SaveChangesAsync(ct);
            return Results.Ok(item.ToDto());
        });

        // ================= Articles / Cẩm nang CMS (any active authenticated admin) =================
        admin.MapGet("/articles", async (ClaimsPrincipal user, OsakaDbContext db, CancellationToken ct) =>
        {
            var scope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (scope.Unauthorized) return Results.Unauthorized();

            var list = await db.Articles.AsNoTracking()
                .OrderByDescending(a => a.Date)
                .ThenBy(a => a.SortOrder)
                .ToListAsync(ct);
            return Results.Ok(list.Select(a => a.ToDto()));
        });

        admin.MapPost("/articles", async (
            SaveArticleRequest req,
            ClaimsPrincipal user,
            OsakaDbContext db,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            var scope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (scope.Unauthorized) return Results.Unauthorized();

            var (error, sanitizedBody, sanitizedHtml, firstSnippet) = ValidateArticleRequest(req);
            if (error is not null) return Results.BadRequest(new { message = error });

            var baseSlug = Slugify(string.IsNullOrWhiteSpace(req.Slug) ? req.Title : req.Slug);
            if (baseSlug.Length < 2)
                return Results.BadRequest(new { message = "Đường dẫn (slug) bài viết không hợp lệ." });

            var slug = baseSlug;
            if (!string.IsNullOrWhiteSpace(req.Slug))
            {
                if (await db.Articles.AsNoTracking().AnyAsync(a => a.Slug == slug, ct))
                    return Results.Conflict(new { message = $"Đường dẫn bài viết '{slug}' đã tồn tại." });
            }
            else
            {
                var suffix = 2;
                while (await db.Articles.AsNoTracking().AnyAsync(a => a.Slug == slug, ct))
                {
                    slug = $"{baseSlug}-{suffix++}";
                }
            }

            var today = BookingLogic.NowVietnam(clock).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var date = !string.IsNullOrWhiteSpace(req.Date) && IsoDateRegex().IsMatch(req.Date.Trim())
                ? req.Date.Trim()
                : today;

            var excerpt = string.IsNullOrWhiteSpace(req.Excerpt)
                ? Truncate(firstSnippet, 220)
                : Truncate(req.Excerpt.Trim(), 600);

            var metaTitle = string.IsNullOrWhiteSpace(req.MetaTitle) ? null : Truncate(req.MetaTitle.Trim(), 250);
            var metaDescription = string.IsNullOrWhiteSpace(req.MetaDescription) ? null : Truncate(req.MetaDescription.Trim(), 500);

            var minSort = await db.Articles.AsNoTracking().Select(a => (int?)a.SortOrder).MinAsync(ct) ?? 1;
            var entity = new ArticleEntity
            {
                Slug = slug,
                Title = req.Title.Trim(),
                Excerpt = excerpt,
                Image = string.IsNullOrWhiteSpace(req.Image) ? DefaultArticleImage : req.Image.Trim(),
                ImagePos = string.IsNullOrWhiteSpace(req.ImagePos) ? null : req.ImagePos.Trim(),
                Category = req.Category.Trim(),
                Date = date,
                Author = string.IsNullOrWhiteSpace(req.Author) ? "Osaka Spa" : req.Author.Trim(),
                BodyJson = sanitizedBody,
                ContentHtml = sanitizedHtml,
                IsActive = req.IsActive ?? true,
                ShowOnHome = req.ShowOnHome ?? true,
                MetaTitle = metaTitle,
                MetaDescription = metaDescription,
                SortOrder = minSort - 1,
            };

            db.Articles.Add(entity);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/articles/{entity.Slug}", entity.ToDto());
        });

        admin.MapPut("/articles/{slug}", async (
            string slug,
            SaveArticleRequest req,
            ClaimsPrincipal user,
            OsakaDbContext db,
            CancellationToken ct) =>
        {
            var scope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (scope.Unauthorized) return Results.Unauthorized();

            var entity = await db.Articles.FirstOrDefaultAsync(a => a.Slug == slug, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy bài viết." });

            var (error, sanitizedBody, sanitizedHtml, firstSnippet) = ValidateArticleRequest(req);
            if (error is not null) return Results.BadRequest(new { message = error });

            var nextTitle = req.Title.Trim();
            var nextExcerpt = string.IsNullOrWhiteSpace(req.Excerpt)
                ? Truncate(firstSnippet, 220)
                : Truncate(req.Excerpt.Trim(), 600);
            var nextImage = string.IsNullOrWhiteSpace(req.Image) ? entity.Image : req.Image.Trim();
            var nextImagePos = string.IsNullOrWhiteSpace(req.ImagePos) ? null : req.ImagePos.Trim();
            var nextCategory = req.Category.Trim();
            var nextDate = !string.IsNullOrWhiteSpace(req.Date) && IsoDateRegex().IsMatch(req.Date.Trim())
                ? req.Date.Trim()
                : entity.Date;
            var nextAuthor = string.IsNullOrWhiteSpace(req.Author) ? entity.Author : req.Author.Trim();
            var nextIsActive = req.IsActive ?? entity.IsActive;
            var nextShowOnHome = req.ShowOnHome ?? entity.ShowOnHome;
            var nextMetaTitle = req.MetaTitle is null
                ? entity.MetaTitle
                : (string.IsNullOrWhiteSpace(req.MetaTitle) ? null : Truncate(req.MetaTitle.Trim(), 250));
            var nextMetaDesc = req.MetaDescription is null
                ? entity.MetaDescription
                : (string.IsNullOrWhiteSpace(req.MetaDescription) ? null : Truncate(req.MetaDescription.Trim(), 500));

            var requestedSlug = string.IsNullOrWhiteSpace(req.Slug) ? slug : Slugify(req.Slug);
            if (requestedSlug.Length < 2)
                return Results.BadRequest(new { message = "Đường dẫn (slug) bài viết không hợp lệ." });

            if (!string.Equals(requestedSlug, slug, StringComparison.Ordinal))
            {
                if (await db.Articles.AsNoTracking().AnyAsync(a => a.Slug == requestedSlug, ct))
                    return Results.Conflict(new { message = $"Đường dẫn bài viết '{requestedSlug}' đã tồn tại." });

                var replacement = new ArticleEntity
                {
                    Slug = requestedSlug,
                    Title = nextTitle,
                    Excerpt = nextExcerpt,
                    Image = nextImage,
                    ImagePos = nextImagePos,
                    Category = nextCategory,
                    Date = nextDate,
                    Author = nextAuthor,
                    BodyJson = sanitizedBody,
                    ContentHtml = sanitizedHtml,
                    IsActive = nextIsActive,
                    ShowOnHome = nextShowOnHome,
                    MetaTitle = nextMetaTitle,
                    MetaDescription = nextMetaDesc,
                    SortOrder = entity.SortOrder,
                };
                db.Articles.Remove(entity);
                db.Articles.Add(replacement);
                await db.SaveChangesAsync(ct);
                return Results.Ok(replacement.ToDto());
            }

            entity.Title = nextTitle;
            entity.Excerpt = nextExcerpt;
            entity.Image = nextImage;
            entity.ImagePos = nextImagePos;
            entity.Category = nextCategory;
            entity.Date = nextDate;
            entity.Author = nextAuthor;
            entity.BodyJson = sanitizedBody;
            entity.ContentHtml = sanitizedHtml;
            entity.IsActive = nextIsActive;
            entity.ShowOnHome = nextShowOnHome;
            entity.MetaTitle = nextMetaTitle;
            entity.MetaDescription = nextMetaDesc;

            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        admin.MapPatch("/articles/{slug}/flags", async (
            string slug,
            PatchArticleFlagsRequest req,
            ClaimsPrincipal user,
            OsakaDbContext db,
            CancellationToken ct) =>
        {
            var scope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (scope.Unauthorized) return Results.Unauthorized();

            var entity = await db.Articles.FirstOrDefaultAsync(a => a.Slug == slug, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy bài viết." });

            if (req.IsActive.HasValue) entity.IsActive = req.IsActive.Value;
            if (req.ShowOnHome.HasValue) entity.ShowOnHome = req.ShowOnHome.Value;

            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        admin.MapDelete("/articles/{slug}", async (
            string slug,
            ClaimsPrincipal user,
            OsakaDbContext db,
            CancellationToken ct) =>
        {
            var scope = await ResolveActiveBranchScopeAsync(user, db, ct);
            if (scope.Unauthorized) return Results.Unauthorized();

            var entity = await db.Articles.FirstOrDefaultAsync(a => a.Slug == slug, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy bài viết." });

            db.Articles.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, $"Đã xóa bài viết '{entity.Title}'."));
        });

        // ================= SuperAdmin-only: Account & Branch Configuration =================
        var superAdmin = admin.MapGroup("").RequireAuthorization("SuperAdminOnly");

        superAdmin.MapGet("/accounts", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var branchNames = await db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, b => b.Name, ct);
            var list = await db.AdminUsers.AsNoTracking()
                .OrderBy(u => u.Role == "SuperAdmin" ? 0 : 1)
                .ThenBy(u => u.BranchId)
                .ThenBy(u => u.Username)
                .ToListAsync(ct);
            return Results.Ok(list.Select(u => u.ToDto(branchNames)));
        });

        superAdmin.MapPost("/accounts", async (CreateAdminAccountRequest req, OsakaDbContext db, AuthService authService, CancellationToken ct) =>
        {
            var username = (req.Username ?? "").Trim();
            if (!UsernameRegex().IsMatch(username))
                return Results.BadRequest(new { message = "Tên đăng nhập gồm 3–32 ký tự chữ, số, '.', '_' hoặc '-'." });

            if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
                return Results.BadRequest(new { message = "Mật khẩu phải có ít nhất 6 ký tự." });

            if (string.IsNullOrWhiteSpace(req.DisplayName) || req.DisplayName.Trim().Length < 2)
                return Results.BadRequest(new { message = "Vui lòng nhập tên hiển thị." });

            if (req.Role is not ("SuperAdmin" or "BranchAdmin"))
                return Results.BadRequest(new { message = "Vai trò phải là SuperAdmin hoặc BranchAdmin." });

            var branchId = req.Role == "SuperAdmin" ? null : (req.BranchId ?? "").Trim();
            if (req.Role == "BranchAdmin")
            {
                if (string.IsNullOrEmpty(branchId) || !await db.Branches.AsNoTracking().AnyAsync(b => b.Id == branchId, ct))
                    return Results.BadRequest(new { message = "Tài khoản cơ sở bắt buộc phải gán vào một cơ sở hợp lệ." });
            }

            if (await db.AdminUsers.AnyAsync(u => u.Username == username, ct))
                return Results.Conflict(new { message = $"Tên đăng nhập '{username}' đã tồn tại." });

            var entity = new AdminUserEntity
            {
                Username = username,
                DisplayName = req.DisplayName.Trim(),
                Role = req.Role,
                BranchId = branchId,
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow,
            };
            entity.PasswordHash = authService.HashPassword(entity, req.Password);

            db.AdminUsers.Add(entity);
            await db.SaveChangesAsync(ct);

            var branchNames = await db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, b => b.Name, ct);
            return Results.Created($"/api/admin/accounts/{entity.Id}", entity.ToDto(branchNames));
        });

        superAdmin.MapPatch("/accounts/{id:int}", async (
            int id,
            UpdateAdminAccountRequest req,
            ClaimsPrincipal user,
            OsakaDbContext db,
            AuthService authService,
            CancellationToken ct) =>
        {
            var entity = await db.AdminUsers.FirstOrDefaultAsync(u => u.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy tài khoản." });

            var currentUsername = user.Identity?.Name ?? "";
            var isSelf = string.Equals(entity.Username, currentUsername, StringComparison.OrdinalIgnoreCase);

            var nextRole = string.IsNullOrWhiteSpace(req.Role) ? entity.Role : req.Role.Trim();
            if (nextRole is not ("SuperAdmin" or "BranchAdmin"))
                return Results.BadRequest(new { message = "Vai trò không hợp lệ." });

            var nextActive = req.IsActive ?? entity.IsActive;
            if (isSelf && (!nextActive || nextRole != "SuperAdmin"))
                return Results.BadRequest(new { message = "Không thể tự khóa hoặc hạ quyền tài khoản đang đăng nhập." });

            if (entity.Role == "SuperAdmin" && (nextRole != "SuperAdmin" || !nextActive))
            {
                var otherSuperAdmins = await db.AdminUsers.CountAsync(u => u.Id != entity.Id && u.Role == "SuperAdmin" && u.IsActive, ct);
                if (otherSuperAdmins == 0)
                    return Results.BadRequest(new { message = "Hệ thống phải giữ lại ít nhất 1 Quản trị tổng đang hoạt động." });
            }

            if (!string.IsNullOrWhiteSpace(req.DisplayName))
                entity.DisplayName = req.DisplayName.Trim();

            entity.Role = nextRole;
            if (nextRole == "SuperAdmin")
            {
                entity.BranchId = null;
            }
            else
            {
                var targetBranch = req.BranchId is not null ? req.BranchId.Trim() : entity.BranchId;
                if (string.IsNullOrEmpty(targetBranch) || !await db.Branches.AsNoTracking().AnyAsync(b => b.Id == targetBranch, ct))
                    return Results.BadRequest(new { message = "Tài khoản cơ sở bắt buộc phải gán vào một cơ sở hợp lệ." });
                entity.BranchId = targetBranch;
            }

            entity.IsActive = nextActive;

            if (!string.IsNullOrWhiteSpace(req.NewPassword))
            {
                if (req.NewPassword.Length < 6)
                    return Results.BadRequest(new { message = "Mật khẩu mới phải có ít nhất 6 ký tự." });
                entity.PasswordHash = authService.HashPassword(entity, req.NewPassword);
            }

            await db.SaveChangesAsync(ct);
            var branchNames = await db.Branches.AsNoTracking().ToDictionaryAsync(b => b.Id, b => b.Name, ct);
            return Results.Ok(entity.ToDto(branchNames));
        });

        superAdmin.MapDelete("/accounts/{id:int}", async (int id, ClaimsPrincipal user, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.AdminUsers.FirstOrDefaultAsync(u => u.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy tài khoản." });

            if (string.Equals(entity.Username, user.Identity?.Name, StringComparison.OrdinalIgnoreCase))
                return Results.BadRequest(new { message = "Không thể tự xóa tài khoản đang đăng nhập." });

            if (entity.Role == "SuperAdmin")
            {
                var otherSuperAdmins = await db.AdminUsers.CountAsync(u => u.Id != entity.Id && u.Role == "SuperAdmin" && u.IsActive, ct);
                if (otherSuperAdmins == 0)
                    return Results.BadRequest(new { message = "Không thể xóa Quản trị tổng cuối cùng." });
            }

            db.AdminUsers.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, $"Đã xóa tài khoản '{entity.Username}'."));
        });

        superAdmin.MapPut("/branches/{id}", async (string id, UpdateBranchConfigRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var branch = await db.Branches.FirstOrDefaultAsync(b => b.Id == id, ct);
            if (branch is null) return Results.NotFound(new { message = "Không tìm thấy cơ sở." });

            if (string.IsNullOrWhiteSpace(req.Name) || string.IsNullOrWhiteSpace(req.Address) || string.IsNullOrWhiteSpace(req.Phone))
                return Results.BadRequest(new { message = "Vui lòng điền đủ tên, địa chỉ và số điện thoại." });

            if (req.Capacity < 1 || req.Capacity > 50)
                return Results.BadRequest(new { message = "Số giường phục vụ phải từ 1 đến 50." });

            var notifEmail = string.IsNullOrWhiteSpace(req.NotificationEmail) ? null : req.NotificationEmail.Trim();
            if (notifEmail is not null && !BookingLogic.IsValidEmail(notifEmail))
                return Results.BadRequest(new { message = "Email nhận đơn của cơ sở không hợp lệ." });

            if (req.Image is not null && req.Image.Trim().Length > 300)
                return Results.BadRequest(new { message = "Đường dẫn ảnh cơ sở tối đa 300 ký tự." });

            branch.Name = req.Name.Trim();
            branch.ShortName = string.IsNullOrWhiteSpace(req.ShortName) ? branch.ShortName : req.ShortName.Trim();
            branch.Address = req.Address.Trim();
            branch.Phone = req.Phone.Trim();
            branch.Hours = string.IsNullOrWhiteSpace(req.Hours) ? branch.Hours : req.Hours.Trim();
            branch.Capacity = req.Capacity;
            if (req.NotificationEmail is not null) branch.NotificationEmail = notifEmail;
            if (!string.IsNullOrWhiteSpace(req.Image)) branch.Image = req.Image.Trim();

            await db.SaveChangesAsync(ct);
            return Results.Ok(branch.ToDto());
        });

        // ================= SuperAdmin-only: SMTP & Order Email Configuration =================
        superAdmin.MapGet("/email-settings", async (OsakaDbContext db, EmailService emailService, CancellationToken ct) =>
        {
            var dto = await emailService.GetSettingsAsync(db, ct);
            return Results.Ok(dto);
        });

        superAdmin.MapPut("/email-settings", async (
            UpdateEmailSettingsRequest req,
            OsakaDbContext db,
            EmailService emailService,
            CancellationToken ct) =>
        {
            var (settings, error) = await emailService.UpdateSettingsAsync(db, req, ct);
            return error is not null ? Results.BadRequest(new { message = error }) : Results.Ok(settings);
        });

        superAdmin.MapPost("/email-settings/test", async (
            TestEmailRequest req,
            EmailService emailService,
            CancellationToken ct) =>
        {
            var res = await emailService.SendTestEmailAsync(req.ToEmail, ct);
            return res.Ok ? Results.Ok(res) : Results.BadRequest(res);
        });
    }

    private static (string? Error, string BodyJson, string? ContentHtml, string FirstSnippet) ValidateArticleRequest(SaveArticleRequest req)
    {
        var title = (req.Title ?? "").Trim();
        if (title.Length < 4 || title.Length > 300)
            return ("Tiêu đề bài viết phải từ 4 đến 300 ký tự.", "[]", null, "");

        var category = (req.Category ?? "").Trim();
        if (!ValidArticleCategories.Contains(category))
            return ("Danh mục bài viết không hợp lệ.", "[]", null, "");

        if (req.Image is not null && req.Image.Trim().Length > 300)
            return ("Đường dẫn ảnh đại diện tối đa 300 ký tự.", "[]", null, "");

        if (req.MetaTitle is not null && req.MetaTitle.Trim().Length > 250)
            return ("Thẻ tiêu đề (Meta Title) tối đa 250 ký tự.", "[]", null, "");

        if (req.MetaDescription is not null && req.MetaDescription.Trim().Length > 500)
            return ("Thẻ mô tả (Meta Description) tối đa 500 ký tự.", "[]", null, "");

        // 1. Parse optional structured Body blocks
        var cleaned = new List<object>();
        string firstSnippet = "";

        if (req.Body.ValueKind == JsonValueKind.Array)
        {
            foreach (var el in req.Body.EnumerateArray())
            {
                if (el.ValueKind != JsonValueKind.Object) continue;
                var type = el.TryGetProperty("type", out var tProp) ? (tProp.GetString() ?? "").Trim().ToLowerInvariant() : "";
                if (type is "h1" or "h2" or "h3" or "p" or "quote")
                {
                    var text = el.TryGetProperty("text", out var txtProp) ? (txtProp.GetString() ?? "").Trim() : "";
                    if (text.Length == 0) continue;
                    cleaned.Add(new { type, text });
                    if (firstSnippet.Length == 0 && type == "p") firstSnippet = text;
                }
                else if (type == "ul")
                {
                    if (!el.TryGetProperty("items", out var itemsProp) || itemsProp.ValueKind != JsonValueKind.Array)
                        continue;
                    var items = itemsProp.EnumerateArray()
                        .Where(x => x.ValueKind == JsonValueKind.String)
                        .Select(x => (x.GetString() ?? "").Trim())
                        .Where(x => x.Length > 0)
                        .ToList();
                    if (items.Count == 0) continue;
                    cleaned.Add(new { type = "ul", items });
                    if (firstSnippet.Length == 0) firstSnippet = string.Join(" · ", items);
                }
            }
        }

        // 2. Parse optional rich HTML content
        string? sanitizedHtml = null;
        if (!string.IsNullOrWhiteSpace(req.ContentHtml))
        {
            var cleanedHtml = SanitizeRichHtml(req.ContentHtml);
            var plainText = ExtractPlainText(cleanedHtml);
            var hasMedia = MediaTagRegex().IsMatch(cleanedHtml);

            if (plainText.Length > 0 || hasMedia)
            {
                sanitizedHtml = cleanedHtml;
                if (firstSnippet.Length == 0)
                    firstSnippet = plainText.Length > 0 ? plainText : title;
                if (cleaned.Count == 0 && plainText.Length > 0)
                    cleaned.Add(new { type = "p", text = Truncate(plainText, 400) });
            }
        }

        if (cleaned.Count == 0 && string.IsNullOrEmpty(sanitizedHtml))
            return ("Vui lòng nhập nội dung bài viết.", "[]", null, "");

        if (firstSnippet.Length == 0) firstSnippet = title;
        return (null, JsonSerializer.Serialize(cleaned, SseJsonOpts), sanitizedHtml, firstSnippet);
    }

    private static string SanitizeRichHtml(string rawHtml)
    {
        var html = DangerousBlockTagRegex().Replace(rawHtml, "");
        html = DangerousVoidTagRegex().Replace(html, "");
        html = IframeTagRegex().Replace(html, m =>
        {
            var attrs = m.Groups[1].Success ? m.Groups[1].Value : m.Groups[2].Value;
            var srcMatch = SrcAttrRegex().Match(attrs);
            if (!srcMatch.Success) return "";
            var src = (srcMatch.Groups[1].Success ? srcMatch.Groups[1].Value
                : srcMatch.Groups[2].Success ? srcMatch.Groups[2].Value
                : srcMatch.Groups[3].Value).Trim();
            var allowed =
                src.StartsWith("https://www.youtube.com/embed/", StringComparison.OrdinalIgnoreCase) ||
                src.StartsWith("https://www.youtube-nocookie.com/embed/", StringComparison.OrdinalIgnoreCase) ||
                src.StartsWith("https://player.vimeo.com/video/", StringComparison.OrdinalIgnoreCase);
            if (!allowed) return "";
            var safeSrc = System.Net.WebUtility.HtmlEncode(src);
            return $"<iframe src=\"{safeSrc}\" frameborder=\"0\" allow=\"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture\" allowfullscreen loading=\"lazy\"></iframe>";
        });
        html = InlineEventAttrRegex().Replace(html, "");
        html = DangerousUrlRegex().Replace(html, "$1#blocked:");
        return html.Trim();
    }

    private static string ExtractPlainText(string html)
    {
        var noTags = HtmlTagRegex().Replace(html, " ");
        var decoded = System.Net.WebUtility.HtmlDecode(noTags);
        return MultiSpaceRegex().Replace(decoded, " ").Trim();
    }

    private static string Slugify(string raw)
    {
        var norm = TextSearch.Normalize(raw);
        var slug = NonSlugRegex().Replace(norm, "-").Trim('-');
        return slug.Length > 120 ? slug[..120].TrimEnd('-') : slug;
    }

    private static string Truncate(string text, int maxLen) =>
        text.Length <= maxLen ? text : text[..(maxLen - 1)].TrimEnd() + "…";

    private static async Task<(bool Unauthorized, string? BranchId)> ResolveActiveBranchScopeAsync(
        ClaimsPrincipal user,
        OsakaDbContext db,
        CancellationToken ct)
    {
        var username = user.Identity?.Name ?? "";
        var account = await db.AdminUsers.AsNoTracking().FirstOrDefaultAsync(u => u.Username == username, ct);
        if (account is null || !account.IsActive) return (true, null);
        return (false, account.Role == "SuperAdmin" ? null : account.BranchId);
    }

    private static async Task<List<BookingEntity>> QueryBookingsAsync(
        OsakaDbContext db,
        string? status,
        string? branch,
        string? date,
        string? q,
        CancellationToken ct)
    {
        var query = db.Bookings.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && status != "all")
            query = query.Where(b => b.Status == status);
        if (!string.IsNullOrWhiteSpace(branch) && branch != "all")
            query = query.Where(b => b.BranchId == branch);
        if (!string.IsNullOrWhiteSpace(date))
            query = query.Where(b => b.Date == date);

        var list = await query.ToListAsync(ct);
        list = list.OrderByDescending(b => b.CreatedAt).ToList();

        var nq = TextSearch.Normalize(q);
        if (nq.Length > 0)
        {
            list = list
                .Where(b => TextSearch.Normalize($"{b.Id} {b.Name} {b.Phone}").Contains(nq, StringComparison.Ordinal))
                .ToList();
        }
        return list;
    }
}
