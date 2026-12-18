using System.Collections.Concurrent;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.EntityFrameworkCore;
using MimeKit;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

public record EmailMessagePayload(
    string SmtpHost,
    int SmtpPort,
    bool UseSsl,
    string Username,
    string Password,
    string FromEmail,
    string FromName,
    string ToEmail,
    string Subject,
    string HtmlBody,
    string PlainTextBody,
    string? RelayUrl = null,
    string? RelaySecret = null
);

public interface IEmailTransport
{
    Task SendAsync(EmailMessagePayload payload, CancellationToken ct = default);
}

public class MailKitEmailTransport : IEmailTransport
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    public async Task SendAsync(EmailMessagePayload payload, CancellationToken ct = default)
    {
        if (payload.SmtpHost.Equals("api:brevo", StringComparison.OrdinalIgnoreCase))
        {
            await SendViaBrevoApiAsync(payload, ct);
            return;
        }

        if (payload.SmtpHost.Equals("api:resend", StringComparison.OrdinalIgnoreCase))
        {
            await SendViaResendApiAsync(payload, ct);
            return;
        }

        if (!string.IsNullOrWhiteSpace(payload.RelayUrl) && !string.IsNullOrWhiteSpace(payload.RelaySecret))
        {
            await SendViaVercelRelayAsync(payload, ct);
            return;
        }

        var msg = new MimeMessage();
        msg.From.Add(new MailboxAddress(payload.FromName, payload.FromEmail));
        msg.To.Add(MailboxAddress.Parse(payload.ToEmail));
        msg.Subject = payload.Subject;

        var builder = new BodyBuilder
        {
            HtmlBody = payload.HtmlBody,
            TextBody = payload.PlainTextBody,
        };
        msg.Body = builder.ToMessageBody();

        using var client = new SmtpClient { Timeout = 15_000 };
        var socketOpts = !payload.UseSsl
            ? SecureSocketOptions.None
            : payload.SmtpPort == 465
                ? SecureSocketOptions.SslOnConnect
                : SecureSocketOptions.StartTls;

        try
        {
            await client.ConnectAsync(payload.SmtpHost, payload.SmtpPort, socketOpts, ct);
            if (!string.IsNullOrWhiteSpace(payload.Username))
            {
                var pwd = payload.SmtpHost.Contains("gmail.com", StringComparison.OrdinalIgnoreCase)
                    ? payload.Password.Replace(" ", "")
                    : payload.Password;
                await client.AuthenticateAsync(payload.Username, pwd, ct);
            }
            await client.SendAsync(new MailKit.SendRequest(msg), ct);
            await client.DisconnectAsync(true, ct);
        }
        catch (TimeoutException ex)
        {
            throw new InvalidOperationException(
                "Kết nối SMTP hết thời gian (Render Free chặn cổng 25/465/587). Hãy thêm biến MAIL_RELAY_SECRET giống nhau trên Vercel + Render (và đặt Địa chỉ website là link Vercel) để gửi Gmail App Password qua cầu HTTPS Vercel.",
                ex);
        }
        catch (Exception ex) when (ex.Message.Contains("timed out", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "Kết nối SMTP hết thời gian (Render Free chặn cổng 25/465/587). Hãy thêm biến MAIL_RELAY_SECRET giống nhau trên Vercel + Render (và đặt Địa chỉ website là link Vercel) để gửi Gmail App Password qua cầu HTTPS Vercel.",
                ex);
        }
    }

    private static async Task SendViaBrevoApiAsync(EmailMessagePayload payload, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(payload.Password))
            throw new InvalidOperationException("Chưa nhập Brevo API Key (xkeysib-...).");

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        req.Headers.Add("api-key", payload.Password.Trim());
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var body = new
        {
            sender = new { name = payload.FromName, email = payload.FromEmail },
            to = new[] { new { email = payload.ToEmail } },
            subject = payload.Subject,
            htmlContent = payload.HtmlBody,
            textContent = payload.PlainTextBody,
        };
        req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");

        using var res = await Http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode)
        {
            var errText = await res.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Brevo API ({(int)res.StatusCode}): {ExtractApiError(errText)}");
        }
    }

    private static async Task SendViaResendApiAsync(EmailMessagePayload payload, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(payload.Password))
            throw new InvalidOperationException("Chưa nhập Resend API Key (re_...).");

        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", payload.Password.Trim());
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var body = new
        {
            from = $"{payload.FromName} <{payload.FromEmail}>",
            to = new[] { payload.ToEmail },
            subject = payload.Subject,
            html = payload.HtmlBody,
            text = payload.PlainTextBody,
        };
        req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");

        using var res = await Http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode)
        {
            var errText = await res.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Resend API ({(int)res.StatusCode}): {ExtractApiError(errText)}");
        }
    }

    private static async Task SendViaVercelRelayAsync(EmailMessagePayload payload, CancellationToken ct)
    {
        using var req = new HttpRequestMessage(HttpMethod.Post, payload.RelayUrl);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", payload.RelaySecret);
        req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

        var body = new
        {
            smtpHost = payload.SmtpHost,
            smtpPort = payload.SmtpPort,
            useSsl = payload.UseSsl,
            username = payload.Username,
            password = payload.Password,
            fromEmail = payload.FromEmail,
            fromName = payload.FromName,
            toEmail = payload.ToEmail,
            subject = payload.Subject,
            htmlBody = payload.HtmlBody,
            plainTextBody = payload.PlainTextBody,
        };
        req.Content = new StringContent(JsonSerializer.Serialize(body), Encoding.UTF8, "application/json");

        using var res = await Http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode)
        {
            var errText = await res.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Vercel Relay ({(int)res.StatusCode}): {ExtractApiError(errText)}");
        }
    }

    private static string ExtractApiError(string raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "Lỗi không xác định";
        try
        {
            using var doc = JsonDocument.Parse(raw);
            if (doc.RootElement.TryGetProperty("message", out var msg))
                return msg.GetString() ?? raw;
        }
        catch { /* ignore */ }
        return raw.Length > 300 ? raw[..300] : raw;
    }
}

public class EmailService(
    IServiceScopeFactory scopeFactory,
    IEmailTransport transport,
    IConfiguration config,
    TimeProvider clock,
    ILogger<EmailService> logger)
{
    private readonly ConcurrentDictionary<Guid, Task> _pending = new();
    private bool? _enabledCache;

    public Task WaitForPendingDispatchesAsync() => Task.WhenAll(_pending.Values);

    private void TrackBackground(Func<Task> work)
    {
        var id = Guid.NewGuid();
        var task = Task.Run(async () =>
        {
            try
            {
                await work();
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Unhandled error in background email dispatch.");
            }
            finally
            {
                _pending.TryRemove(id, out _);
            }
        });
        _pending[id] = task;
    }

    public async Task<EmailSettingsDto> GetSettingsAsync(OsakaDbContext db, CancellationToken ct = default)
    {
        var setting = await EnsureSettingRowAsync(db, ct);
        var branches = await db.Branches.AsNoTracking().OrderBy(b => b.SortOrder).ToListAsync(ct);
        return ToDto(setting, branches);
    }

    public async Task<(EmailSettingsDto? Settings, string? Error)> UpdateSettingsAsync(
        OsakaDbContext db,
        UpdateEmailSettingsRequest req,
        CancellationToken ct = default)
    {
        var host = (req.SmtpHost ?? "").Trim();
        if (req.SmtpPort < 1 || req.SmtpPort > 65535)
            return (null, "Cổng SMTP phải nằm trong khoảng 1–65535.");

        var fromEmail = (req.FromEmail ?? "").Trim();
        if (!string.IsNullOrEmpty(fromEmail) && !BookingLogic.IsValidEmail(fromEmail))
            return (null, "Địa chỉ Email người gửi (From Email) không hợp lệ.");

        var adminEmail = (req.AdminNotificationEmail ?? "").Trim();
        if (!string.IsNullOrEmpty(adminEmail) && !BookingLogic.IsValidEmail(adminEmail))
            return (null, "Email nhận đơn Quản trị tổng không hợp lệ.");

        if (req.Enabled && (string.IsNullOrEmpty(host) || string.IsNullOrEmpty(fromEmail)))
            return (null, "Để bật gửi mail tự động, vui lòng điền Máy chủ SMTP và Email người gửi.");

        if (req.BranchEmails is not null)
        {
            foreach (var (_, email) in req.BranchEmails)
            {
                var trimmed = (email ?? "").Trim();
                if (!string.IsNullOrEmpty(trimmed) && !BookingLogic.IsValidEmail(trimmed))
                    return (null, $"Email nhận đơn cơ sở '{trimmed}' không hợp lệ.");
            }
        }

        var setting = await EnsureSettingRowAsync(db, ct);
        setting.Enabled = req.Enabled;
        setting.SmtpHost = host;
        setting.SmtpPort = req.SmtpPort;
        setting.UseSsl = req.UseSsl;
        setting.Username = (req.Username ?? "").Trim();

        if (req.ClearPassword)
            setting.Password = "";
        else if (!string.IsNullOrEmpty(req.Password))
            setting.Password = host.Contains("gmail.com", StringComparison.OrdinalIgnoreCase)
                ? req.Password.Replace(" ", "")
                : req.Password;

        setting.FromEmail = fromEmail;
        setting.FromName = string.IsNullOrWhiteSpace(req.FromName) ? "Osaka Spa" : req.FromName.Trim();
        setting.AdminNotificationEmail = adminEmail;
        setting.SiteUrl = string.IsNullOrWhiteSpace(req.SiteUrl) ? "http://localhost:5173" : req.SiteUrl.Trim().TrimEnd('/');
        setting.SendCustomerOnCreate = req.SendCustomerOnCreate;
        setting.SendCustomerOnConfirm = req.SendCustomerOnConfirm;
        setting.SendCustomerOnCancel = req.SendCustomerOnCancel;
        setting.SendAdminOnNewOrder = req.SendAdminOnNewOrder;
        setting.UpdatedAt = clock.GetUtcNow();

        var branches = await db.Branches.OrderBy(b => b.SortOrder).ToListAsync(ct);
        if (req.BranchEmails is not null)
        {
            foreach (var b in branches)
            {
                if (req.BranchEmails.TryGetValue(b.Id, out var raw))
                {
                    var trimmed = (raw ?? "").Trim();
                    b.NotificationEmail = string.IsNullOrEmpty(trimmed) ? null : trimmed;
                }
            }
        }

        await db.SaveChangesAsync(ct);
        _enabledCache = setting.Enabled;
        return (ToDto(setting, branches), null);
    }

    public void QueueNewBookingNotifications(string bookingId)
    {
        if (_enabledCache == false) return;
        TrackBackground(() => ProcessNewBookingNotificationsAsync(bookingId));
    }

    public void QueueBookingStatusNotification(string bookingId, string newStatus)
    {
        if (_enabledCache == false) return;
        if (newStatus is not ("confirmed" or "cancelled")) return;
        TrackBackground(() => ProcessBookingStatusNotificationAsync(bookingId, newStatus));
    }

    public async Task<EmailActionResultDto> SendCustomerConfirmationNowAsync(
        string bookingId,
        CancellationToken ct = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OsakaDbContext>();

        var booking = await db.Bookings.AsNoTracking()
            .Include(b => b.Branch)
            .Include(b => b.Treatment)
            .FirstOrDefaultAsync(b => b.Id == bookingId, ct);
        if (booking is null)
            return new EmailActionResultDto(false, "Không tìm thấy đơn đặt lịch.");

        if (string.IsNullOrWhiteSpace(booking.Email) || !BookingLogic.IsValidEmail(booking.Email))
            return new EmailActionResultDto(false, "Đơn đặt lịch này không có địa chỉ email khách hàng.");

        var setting = await EnsureSettingRowAsync(db, ct);
        if (string.IsNullOrWhiteSpace(setting.SmtpHost) || string.IsNullOrWhiteSpace(setting.FromEmail))
            return new EmailActionResultDto(false, "Chưa cấu hình máy chủ SMTP và Email người gửi trong mục Cấu hình Mail.");

        var isConfirmed = booking.Status is "confirmed" or "completed";
        var kind = isConfirmed ? "customer_confirmed" : "customer_received";
        var (subject, html, text) = BuildCustomerBookingEmail(booking, setting, isConfirmed ? "confirmed" : "received");

        var log = await DispatchAndLogAsync(
            db, setting, booking.Id, booking.BranchId, kind, booking.Email, subject, html, text, ignoreEnabledFlag: true, ct);

        return log.Status == "sent"
            ? new EmailActionResultDto(true, $"Đã gửi email xác nhận tới {booking.Email}", log.ToDto())
            : new EmailActionResultDto(false, $"Gửi mail thất bại: {log.ErrorMessage}", log.ToDto());
    }

    public async Task<EmailActionResultDto> SendTestEmailAsync(string toEmail, CancellationToken ct = default)
    {
        var target = (toEmail ?? "").Trim();
        if (!BookingLogic.IsValidEmail(target))
            return new EmailActionResultDto(false, "Địa chỉ email nhận thử không hợp lệ.");

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OsakaDbContext>();
        var setting = await EnsureSettingRowAsync(db, ct);

        if (string.IsNullOrWhiteSpace(setting.SmtpHost) || string.IsNullOrWhiteSpace(setting.FromEmail))
            return new EmailActionResultDto(false, "Vui lòng điền Máy chủ SMTP và Email người gửi rồi lưu cấu hình trước khi gửi thử.");

        var nowStr = BookingLogic.NowVietnam(clock).ToString("HH:mm dd/MM/yyyy", CultureInfo.InvariantCulture);
        var (relayUrl, _) = ResolveRelay(setting);
        var modeLabel = setting.SmtpHost.Equals("api:brevo", StringComparison.OrdinalIgnoreCase)
            ? "Brevo HTTP API (HTTPS 443)"
            : setting.SmtpHost.Equals("api:resend", StringComparison.OrdinalIgnoreCase)
                ? "Resend HTTP API (HTTPS 443)"
                : relayUrl is not null
                    ? $"{setting.SmtpHost}:{setting.SmtpPort} (qua Vercel HTTPS Relay)"
                    : $"{setting.SmtpHost}:{setting.SmtpPort}";
        var subject = "[Osaka Spa] Kiểm tra cấu hình gửi email thành công";
        var html = WrapLayout(
            "Kiểm tra cấu hình Email",
            "Kết nối gửi email của Osaka Spa đã hoạt động!",
            $"""
            <p style="margin:0 0 12px;color:#333;">Xin chào,</p>
            <p style="margin:0 0 14px;color:#333;">Đây là thư kiểm tra tự động gửi từ hệ thống quản trị <strong>Osaka Spa</strong> lúc <strong>{H(nowStr)}</strong>.</p>
            <table style="width:100%;border-collapse:collapse;background:#faf6ef;border-radius:8px;overflow:hidden;margin:12px 0;">
              <tr><td style="padding:10px 14px;color:#666;width:42%;">Phương thức gửi</td><td style="padding:10px 14px;font-weight:600;color:#222;">{H(modeLabel)}</td></tr>
              <tr><td style="padding:10px 14px;color:#666;border-top:1px solid #eadfcd;">Bảo mật</td><td style="padding:10px 14px;font-weight:600;color:#222;border-top:1px solid #eadfcd;">{(setting.UseSsl ? "HTTPS / SSL-TLS" : "Không mã hóa")}</td></tr>
              <tr><td style="padding:10px 14px;color:#666;border-top:1px solid #eadfcd;">Người gửi</td><td style="padding:10px 14px;font-weight:600;color:#222;border-top:1px solid #eadfcd;">{H(setting.FromName)} &lt;{H(setting.FromEmail)}&gt;</td></tr>
            </table>
            <p style="margin:14px 0 0;color:#555;font-size:13px;">Bạn có thể bật công tắc <strong>Bật gửi email tự động</strong> để hệ thống tự nhận thông báo đơn mới và gửi xác nhận cho khách hàng.</p>
            """,
            setting.SiteUrl + "/admin",
            "Mở trang quản trị Osaka Spa");

        var text = $"Osaka Spa - Kiem tra cau hinh email thanh cong luc {nowStr}. SMTP: {setting.SmtpHost}:{setting.SmtpPort}.";

        var log = await DispatchAndLogAsync(
            db, setting, null, null, "test", target, subject, html, text, ignoreEnabledFlag: true, ct);

        return log.Status == "sent"
            ? new EmailActionResultDto(true, $"Đã gửi email kiểm tra thành công tới {target}!", log.ToDto())
            : new EmailActionResultDto(false, $"Kết nối SMTP thất bại: {log.ErrorMessage}", log.ToDto());
    }

    private async Task ProcessNewBookingNotificationsAsync(string bookingId)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OsakaDbContext>();

        var booking = await db.Bookings.AsNoTracking()
            .Include(b => b.Branch)
            .Include(b => b.Treatment)
            .FirstOrDefaultAsync(b => b.Id == bookingId);
        if (booking is null) return;

        var setting = await EnsureSettingRowAsync(db);
        if (!setting.Enabled) return;

        // 1. Send new-order notification to branch email + SuperAdmin email (deduplicated)
        if (setting.SendAdminOnNewOrder)
        {
            var recipients = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (!string.IsNullOrWhiteSpace(booking.Branch?.NotificationEmail) && BookingLogic.IsValidEmail(booking.Branch.NotificationEmail))
                recipients.Add(booking.Branch.NotificationEmail.Trim());
            if (!string.IsNullOrWhiteSpace(setting.AdminNotificationEmail) && BookingLogic.IsValidEmail(setting.AdminNotificationEmail))
                recipients.Add(setting.AdminNotificationEmail.Trim());

            var (subject, html, text) = BuildAdminNewOrderEmail(booking, setting);
            foreach (var to in recipients)
            {
                await DispatchAndLogAsync(db, setting, booking.Id, booking.BranchId, "admin_new_order", to, subject, html, text, ignoreEnabledFlag: false);
            }
        }

        // 2. Send order-received email to customer (if email provided)
        if (setting.SendCustomerOnCreate && !string.IsNullOrWhiteSpace(booking.Email) && BookingLogic.IsValidEmail(booking.Email))
        {
            var (subject, html, text) = BuildCustomerBookingEmail(booking, setting, "received");
            await DispatchAndLogAsync(db, setting, booking.Id, booking.BranchId, "customer_received", booking.Email.Trim(), subject, html, text, ignoreEnabledFlag: false);
        }
    }

    private async Task ProcessBookingStatusNotificationAsync(string bookingId, string newStatus)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OsakaDbContext>();

        var booking = await db.Bookings.AsNoTracking()
            .Include(b => b.Branch)
            .Include(b => b.Treatment)
            .FirstOrDefaultAsync(b => b.Id == bookingId);
        if (booking is null || string.IsNullOrWhiteSpace(booking.Email) || !BookingLogic.IsValidEmail(booking.Email))
            return;

        var setting = await EnsureSettingRowAsync(db);
        if (!setting.Enabled) return;

        if (newStatus == "confirmed" && setting.SendCustomerOnConfirm)
        {
            var (subject, html, text) = BuildCustomerBookingEmail(booking, setting, "confirmed");
            await DispatchAndLogAsync(db, setting, booking.Id, booking.BranchId, "customer_confirmed", booking.Email.Trim(), subject, html, text, ignoreEnabledFlag: false);
        }
        else if (newStatus == "cancelled" && setting.SendCustomerOnCancel)
        {
            var (subject, html, text) = BuildCustomerBookingEmail(booking, setting, "cancelled");
            await DispatchAndLogAsync(db, setting, booking.Id, booking.BranchId, "customer_cancelled", booking.Email.Trim(), subject, html, text, ignoreEnabledFlag: false);
        }
    }

    private async Task<EmailLogEntity> DispatchAndLogAsync(
        OsakaDbContext db,
        EmailSettingEntity setting,
        string? bookingId,
        string? branchId,
        string kind,
        string toEmail,
        string subject,
        string htmlBody,
        string plainTextBody,
        bool ignoreEnabledFlag,
        CancellationToken ct = default)
    {
        var log = new EmailLogEntity
        {
            BookingId = bookingId,
            BranchId = branchId,
            Kind = kind,
            ToEmail = toEmail,
            Subject = subject.Length > 300 ? subject[..300] : subject,
            CreatedAt = clock.GetUtcNow(),
        };

        if (!ignoreEnabledFlag && !setting.Enabled)
        {
            log.Status = "skipped";
            log.ErrorMessage = "Chưa bật tính năng gửi email tự động.";
        }
        else if (string.IsNullOrWhiteSpace(setting.SmtpHost) || string.IsNullOrWhiteSpace(setting.FromEmail))
        {
            log.Status = "skipped";
            log.ErrorMessage = "Thiếu cấu hình Máy chủ SMTP hoặc Email người gửi.";
        }
        else
        {
            try
            {
                var (relayUrl, relaySecret) = ResolveRelay(setting);
                await transport.SendAsync(new EmailMessagePayload(
                    setting.SmtpHost,
                    setting.SmtpPort,
                    setting.UseSsl,
                    setting.Username,
                    setting.Password,
                    setting.FromEmail,
                    setting.FromName,
                    toEmail,
                    subject,
                    htmlBody,
                    plainTextBody,
                    relayUrl,
                    relaySecret), ct);
                log.Status = "sent";
            }
            catch (Exception ex)
            {
                log.Status = "failed";
                log.ErrorMessage = ex.Message.Length > 1000 ? ex.Message[..1000] : ex.Message;
                logger.LogWarning(ex, "Failed to send {Kind} email to {To} (booking {BookingId}).", kind, toEmail, bookingId);
            }
        }

        db.EmailLogs.Add(log);
        await db.SaveChangesAsync(ct);
        return log;
    }

    private async Task<EmailSettingEntity> EnsureSettingRowAsync(OsakaDbContext db, CancellationToken ct = default)
    {
        var row = await db.EmailSettings.FirstOrDefaultAsync(x => x.Id == 1, ct);
        if (row is not null)
        {
            _enabledCache = row.Enabled;
            return row;
        }

        row = new EmailSettingEntity
        {
            Id = 1,
            Enabled = false,
            SmtpHost = "smtp.gmail.com",
            SmtpPort = 587,
            UseSsl = true,
            FromName = "Osaka Spa",
            SiteUrl = "http://localhost:5173",
            UpdatedAt = clock.GetUtcNow(),
        };
        db.EmailSettings.Add(row);
        await db.SaveChangesAsync(ct);
        _enabledCache = row.Enabled;
        return row;
    }

    private (string? RelayUrl, string? RelaySecret) ResolveRelay(EmailSettingEntity s)
    {
        var secret = (Environment.GetEnvironmentVariable("MAIL_RELAY_SECRET") ?? config["Email:RelaySecret"] ?? "").Trim();
        if (string.IsNullOrEmpty(secret)) return (null, null);

        var url = (Environment.GetEnvironmentVariable("MAIL_RELAY_URL") ?? config["Email:RelayUrl"] ?? "").Trim();
        if (string.IsNullOrEmpty(url) && s.SiteUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            url = $"{s.SiteUrl.TrimEnd('/')}/api/send-mail";
        }
        return string.IsNullOrEmpty(url) ? (null, null) : (url, secret);
    }

    private EmailSettingsDto ToDto(EmailSettingEntity s, List<BranchEntity> branches)
    {
        var (relayUrl, _) = ResolveRelay(s);
        return new(
            s.Enabled,
            s.SmtpHost,
            s.SmtpPort,
            s.UseSsl,
            s.Username,
            !string.IsNullOrEmpty(s.Password),
            s.FromEmail,
            s.FromName,
            s.AdminNotificationEmail,
            s.SiteUrl,
            s.SendCustomerOnCreate,
            s.SendCustomerOnConfirm,
            s.SendCustomerOnCancel,
            s.SendAdminOnNewOrder,
            s.UpdatedAt.ToString("O"),
            branches.Select(b => new BranchEmailDto(b.Id, b.Name, b.NotificationEmail)).ToList(),
            relayUrl is not null,
            relayUrl);
    }

    private static (string Subject, string Html, string Text) BuildAdminNewOrderEmail(BookingEntity b, EmailSettingEntity s)
    {
        var branchName = b.Branch?.Name ?? b.BranchId;
        var treatmentName = b.Treatment?.Name ?? b.ServiceId;
        var dateVn = FormatDateVn(b.Date);
        var totalVn = b.Total > 0 ? FormatVnd(b.Total) : "Liên hệ";
        var timeDisplay = string.IsNullOrWhiteSpace(b.Time) ? "Linh hoạt" : b.Time;
        var whenShort = string.IsNullOrWhiteSpace(b.Time) ? dateVn : $"{b.Time} {dateVn}";

        var subject = $"[Đơn mới {b.Id}] {b.Name} – {branchName} ({whenShort})";
        var body = $"""
            <p style="margin:0 0 12px;color:#333;">Hệ thống vừa tiếp nhận một đơn đặt lịch mới tại <strong>{H(branchName)}</strong>:</p>
            {OrderTableHtml(b, branchName, treatmentName, dateVn, totalVn, includeCustomer: true)}
            <p style="margin:14px 0 0;color:#555;font-size:13px;">Vui lòng đăng nhập trang quản trị để xác nhận đơn và gửi email xác nhận cho khách hàng.</p>
            """;
        var html = WrapLayout("Thông báo đơn đặt lịch mới", $"Mã đơn: {b.Id}", body, $"{s.SiteUrl}/admin", "Mở trang quản trị xử lý đơn");
        var text = $"Don dat lich moi {b.Id} - Khach: {b.Name} ({b.Phone}) - Co so: {branchName} - Dich vu: {treatmentName} - Gio: {timeDisplay} {dateVn} - Tam tinh: {totalVn}. Quan tri: {s.SiteUrl}/admin";
        return (subject, html, text);
    }

    private static (string Subject, string Html, string Text) BuildCustomerBookingEmail(BookingEntity b, EmailSettingEntity s, string stage)
    {
        var branchName = b.Branch?.Name ?? b.BranchId;
        var branchAddress = b.Branch?.Address ?? "";
        var branchPhone = b.Branch?.Phone ?? "0912 110 729";
        var treatmentName = b.Treatment?.Name ?? b.ServiceId;
        var dateVn = FormatDateVn(b.Date);
        var totalVn = b.Total > 0 ? FormatVnd(b.Total) : "Liên hệ";
        var timeDisplay = string.IsNullOrWhiteSpace(b.Time) ? "Linh hoạt" : b.Time;
        var whenShort = string.IsNullOrWhiteSpace(b.Time) ? dateVn : $"{b.Time} {dateVn}";
        var lookupUrl = $"{s.SiteUrl}/lich-hen?q={Uri.EscapeDataString(b.Id)}";

        var (subject, heading, subheading, intro, footerNote) = stage switch
        {
            "confirmed" => (
                $"[Osaka Spa] Xác nhận lịch hẹn {b.Id} ({whenShort})",
                "Lịch hẹn đã được xác nhận",
                $"Mã lịch hẹn: {b.Id}",
                $"Xin chào <strong>{H(b.Name)}</strong>, Osaka Spa trân trọng xác nhận lịch hẹn của Quý khách tại <strong>{H(branchName)}</strong>. Đội ngũ kỹ thuật viên đã sẵn sàng đón tiếp Quý khách.",
                $"Quý khách vui lòng đến trước giờ hẹn 10 phút để thưởng trà thảo dược và thư giãn. Cần hỗ trợ thay đổi lịch hẹn, vui lòng gọi <strong>{H(branchPhone)}</strong>."
            ),
            "cancelled" => (
                $"[Osaka Spa] Thông báo hủy lịch hẹn {b.Id}",
                "Thông báo hủy lịch hẹn",
                $"Mã lịch hẹn: {b.Id}",
                $"Xin chào <strong>{H(b.Name)}</strong>, lịch hẹn <strong>{H(b.Id)}</strong> của Quý khách tại <strong>{H(branchName)}</strong> đã được chuyển sang trạng thái <strong>Đã hủy</strong>.",
                $"Rất mong sớm được đón tiếp Quý khách vào một dịp gần nhất. Hotline hỗ trợ: <strong>{H(branchPhone)}</strong>."
            ),
            _ => (
                $"[Osaka Spa] Tiếp nhận yêu cầu đặt lịch {b.Id}",
                "Cảm ơn Quý khách đã đặt lịch",
                $"Mã lịch hẹn: {b.Id}",
                $"Xin chào <strong>{H(b.Name)}</strong>, Osaka Spa đã tiếp nhận yêu cầu đặt lịch của Quý khách tại <strong>{H(branchName)}</strong>. Lễ tân sẽ liên hệ xác nhận trong ít phút.",
                $"Địa chỉ cơ sở: {H(branchAddress)} · Hotline: <strong>{H(branchPhone)}</strong>. Quý khách có thể hủy lịch miễn phí trước giờ hẹn ít nhất 2 tiếng."
            ),
        };

        var body = $"""
            <p style="margin:0 0 14px;color:#333;">{intro}</p>
            {OrderTableHtml(b, branchName, treatmentName, dateVn, totalVn, includeCustomer: false, branchAddress: branchAddress)}
            <p style="margin:14px 0 0;color:#555;font-size:13px;">{footerNote}</p>
            """;

        var html = WrapLayout(heading, subheading, body, lookupUrl, "Tra cứu lịch hẹn trực tuyến");
        var text = $"{heading} ({b.Id}) - Co so: {branchName} ({branchAddress}) - Dich vu: {treatmentName} - Thoi gian: {timeDisplay} {dateVn} - So khach: {b.People} - Tam tinh: {totalVn}. Tra cuu: {lookupUrl}";
        return (subject, html, text);
    }

    private static string OrderTableHtml(
        BookingEntity b,
        string branchName,
        string treatmentName,
        string dateVn,
        string totalVn,
        bool includeCustomer,
        string? branchAddress = null)
    {
        var rows = new List<(string Label, string Value)>();
        if (includeCustomer)
        {
            rows.Add(("Khách hàng", H(b.Name)));
            rows.Add(("Số điện thoại", H(b.Phone)));
            if (!string.IsNullOrWhiteSpace(b.Email)) rows.Add(("Email khách", H(b.Email)));
        }
        rows.Add(("Mã lịch hẹn", $"<strong>{H(b.Id)}</strong>"));
        rows.Add(("Cơ sở", string.IsNullOrWhiteSpace(branchAddress) ? H(branchName) : $"{H(branchName)}<br/><span style=\"font-size:12px;color:#666;\">{H(branchAddress)}</span>"));
        rows.Add(("Dịch vụ", $"{H(treatmentName)} ({b.Duration} phút)"));
        var timeLabel = string.IsNullOrWhiteSpace(b.Time) ? "Linh hoạt (spa liên hệ xác nhận giờ)" : b.Time;
        rows.Add(("Thời gian hẹn", $"<strong>{H(timeLabel)} – {H(dateVn)}</strong>"));
        rows.Add(("Số lượng khách", $"{b.People} người"));
        rows.Add(("Tạm tính", $"<strong style=\"color:#6e0008;\">{H(totalVn)}</strong>"));
        if (!string.IsNullOrWhiteSpace(b.Note)) rows.Add(("Ghi chú", H(b.Note)));

        var trs = string.Join("", rows.Select((r, idx) =>
        {
            var border = idx == 0 ? "" : "border-top:1px solid #eadfcd;";
            return $"<tr><td style=\"padding:10px 14px;color:#666;width:38%;vertical-align:top;{border}\">{r.Label}</td><td style=\"padding:10px 14px;color:#222;vertical-align:top;{border}\">{r.Value}</td></tr>";
        }));

        return $"<table style=\"width:100%;border-collapse:collapse;background:#faf6ef;border:1px solid #eadfcd;border-radius:8px;overflow:hidden;margin:12px 0;font-size:14px;\">{trs}</table>";
    }

    private static string WrapLayout(string heading, string subheading, string innerHtml, string ctaUrl, string ctaLabel) =>
        $"""
        <!DOCTYPE html>
        <html lang="vi">
        <head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
        <body style="margin:0;padding:24px 12px;background:#f4ece1;font-family:'Segoe UI',Roboto,Arial,sans-serif;line-height:1.6;">
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2cfa9;box-shadow:0 8px 24px rgba(76,1,3,0.08);">
            <div style="background:linear-gradient(135deg,#6e0008,#4c0103);padding:26px 24px;text-align:center;border-bottom:3px solid #e8b959;">
              <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#feeccc;opacity:0.9;">OSAKA SPA · DƯỠNG SINH NHẬT BẢN</div>
              <h1 style="margin:8px 0 4px;font-size:24px;color:#e8b959;font-weight:700;">{H(heading)}</h1>
              <div style="font-size:14px;color:#feeccc;">{H(subheading)}</div>
            </div>
            <div style="padding:24px;">
              {innerHtml}
              <div style="text-align:center;margin-top:22px;">
                <a href="{H(ctaUrl)}" style="display:inline-block;padding:12px 24px;background:linear-gradient(135deg,#f3d280,#c89438);color:#3d0407;text-decoration:none;font-weight:700;border-radius:999px;font-size:14px;">{H(ctaLabel)}</a>
              </div>
            </div>
            <div style="background:#faf6ef;padding:14px 24px;text-align:center;font-size:12px;color:#7a6855;border-top:1px solid #eadfcd;">
              © Osaka Spa · Chăm sóc sức khỏe & sắc đẹp chuẩn Nhật Bản
            </div>
          </div>
        </body>
        </html>
        """;

    private static string H(string? s) => WebUtility.HtmlEncode(s ?? "");

    private static string FormatDateVn(string isoDate)
    {
        if (DateOnly.TryParseExact(isoDate, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var d))
            return d.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
        return isoDate;
    }

    private static string FormatVnd(int amount) =>
        string.Format(CultureInfo.GetCultureInfo("vi-VN"), "{0:N0}đ", amount);
}
