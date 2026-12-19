using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Tests;

public class FakeEmailTransport : IEmailTransport
{
    public ConcurrentBag<EmailMessagePayload> Sent { get; } = [];

    public Task SendAsync(EmailMessagePayload payload, CancellationToken ct = default)
    {
        Sent.Add(payload);
        return Task.CompletedTask;
    }
}

public class OsakaApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _connString = $"DataSource=osaka_test_{Guid.NewGuid():N};Mode=Memory;Cache=Shared";
    private SqliteConnection? _keepAlive;
    public FakeEmailTransport EmailTransport { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDbContextOptionsConfiguration<OsakaDbContext>>();
            services.RemoveAll<DbContextOptions<OsakaDbContext>>();
            services.RemoveAll<OsakaDbContext>();
            services.AddDbContext<OsakaDbContext>(opt => opt.UseSqlite(_connString));

            services.RemoveAll<IEmailTransport>();
            services.AddSingleton<IEmailTransport>(EmailTransport);
        });
    }

    public async Task InitializeAsync()
    {
        _keepAlive = new SqliteConnection(_connString);
        await _keepAlive.OpenAsync();
    }

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        if (_keepAlive is not null) await _keepAlive.DisposeAsync();
    }
}

public class ApiIntegrationTests : IClassFixture<OsakaApiFactory>
{
    private readonly OsakaApiFactory _factory;
    private readonly HttpClient _client;

    public ApiIntegrationTests(OsakaApiFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    private static string FutureIsoDate(int daysAhead = 3) =>
        DateOnly.FromDateTime(DateTime.Now.AddDays(daysAhead)).ToString("yyyy-MM-dd");

    [Fact]
    public async Task HealthAndCatalog_ReturnSeededData()
    {
        var health = await _client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, health.StatusCode);

        var catalog = await _client.GetFromJsonAsync<CatalogDto>("/api/catalog");
        Assert.NotNull(catalog);
        Assert.Equal(3, catalog!.Branches.Count);
        Assert.Equal(5, catalog.Services.Count);
        Assert.Equal(20, catalog.Treatments.Count);
        Assert.Equal(6, catalog.Promotions.Count);
        Assert.Equal(5, catalog.Testimonials.Count);
        Assert.Equal(6, catalog.Articles.Count);
        Assert.Equal(5, catalog.HomeFaqs.Count);
    }

    [Fact]
    public async Task Search_FindsVietnameseWithoutDiacritics()
    {
        var res = await _client.GetFromJsonAsync<SearchResponseDto>("/api/search?q=goi%20dau");
        Assert.NotNull(res);
        Assert.NotEmpty(res!.Services);
        Assert.Contains(res.Services, s => s.Slug == "goi-dau-duong-sinh");
        Assert.NotEmpty(res.Treatments);
    }

    [Fact]
    public async Task BookingLifecycle_CreateLookupCancel_AndAdminProtection()
    {
        var date = FutureIsoDate(5);

        // 1. Check live slots
        var slotsRes = await _client.GetFromJsonAsync<SlotsResponseDto>($"/api/slots?branchId=linh-nam&date={date}&serviceId=tl-co-vai-gay-nu&people=2");
        Assert.NotNull(slotsRes);
        Assert.Equal(24, slotsRes!.Slots.Count);
        Assert.True(slotsRes.Slots.First(s => s.Time == "14:00").Available);

        // 2. Invalid request -> 400 with field errors
        var badRes = await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest("", "123", null, 0, "", "", "", "", null));
        Assert.Equal(HttpStatusCode.BadRequest, badRes.StatusCode);
        var badPayload = await badRes.Content.ReadFromJsonAsync<CreateBookingResponse>();
        Assert.NotNull(badPayload);
        Assert.Null(badPayload!.Booking);
        Assert.True(badPayload.Errors.Count >= 5);

        // 3. Valid booking -> 201 with 5% group discount (2 × 250,000 − 5% = 475,000)
        var createRes = await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
            "Nguyễn Thị Hoa", "0912 345 678", "hoa@example.com", 2, "linh-nam", "tl-co-vai-gay-nu", date, "14:00", "Phòng yên tĩnh"));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<CreateBookingResponse>();
        Assert.NotNull(created?.Booking);
        Assert.Equal(475_000, created!.Booking!.Total);
        Assert.Equal("0912345678", created.Booking.Phone);
        Assert.Equal("pending", created.Booking.Status);

        var code = created.Booking.Id;

        // 4. Lookup by code and by phone
        var byCode = await _client.GetFromJsonAsync<List<BookingDto>>($"/api/bookings/lookup?q={code}");
        Assert.Single(byCode!);
        var byPhone = await _client.GetFromJsonAsync<List<BookingDto>>("/api/bookings/lookup?q=0912%20345%20678");
        Assert.Contains(byPhone!, b => b.Id == code);

        // 5. Admin endpoints require JWT
        var unauth = await _client.GetAsync("/api/admin/bookings");
        Assert.Equal(HttpStatusCode.Unauthorized, unauth.StatusCode);

        // 6. Wrong credentials -> 401
        var badLogin = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin", "wrong"));
        Assert.Equal(HttpStatusCode.Unauthorized, badLogin.StatusCode);

        // 7. Valid login -> JWT works on summary, bookings, status update, CSV export
        var loginRes = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin", "OsakaSpa@2026"));
        Assert.Equal(HttpStatusCode.OK, loginRes.StatusCode);
        var login = await loginRes.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.False(string.IsNullOrWhiteSpace(login?.Token));

        using var authReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/admin/bookings/{code}/status");
        authReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", login!.Token);
        authReq.Content = JsonContent.Create(new UpdateStatusRequest("confirmed"));
        var statusRes = await _client.SendAsync(authReq);
        Assert.Equal(HttpStatusCode.OK, statusRes.StatusCode);
        var updated = await statusRes.Content.ReadFromJsonAsync<BookingDto>();
        Assert.Equal("confirmed", updated!.Status);

        using var csvReq = new HttpRequestMessage(HttpMethod.Get, "/api/admin/bookings/export");
        csvReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", login.Token);
        var csvRes = await _client.SendAsync(csvReq);
        Assert.Equal(HttpStatusCode.OK, csvRes.StatusCode);
        var csvText = await csvRes.Content.ReadAsStringAsync();
        Assert.Contains(code, csvText);

        // 8. Cancel booking (> 2h ahead)
        var cancelRes = await _client.PostAsync($"/api/bookings/{code}/cancel", null);
        Assert.Equal(HttpStatusCode.OK, cancelRes.StatusCode);
        var afterCancel = await _client.GetFromJsonAsync<List<BookingDto>>($"/api/bookings/lookup?q={code}");
        Assert.Equal("cancelled", afterCancel![0].Status);
    }

    [Fact]
    public async Task ConcurrentBookings_NeverOverbookBranchCapacity()
    {
        // Phú Đô has capacity = 5 beds. Fire 8 concurrent 1-guest bookings at the exact same slot.
        var date = FutureIsoDate(8);
        var tasks = Enumerable.Range(0, 8).Select(i =>
            _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
                $"Khách Hàng {(char)('A' + i)}", $"09880000{i:00}", null, 1, "phu-do", "tl-chan-nu", date, "16:00", null)));

        var responses = await Task.WhenAll(tasks);
        var succeeded = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        var rejected = responses.Count(r => r.StatusCode == HttpStatusCode.BadRequest);

        Assert.Equal(5, succeeded);
        Assert.Equal(3, rejected);
    }

    [Fact]
    public async Task Consultation_CreateAndMarkHandled()
    {
        var res = await _client.PostAsJsonAsync("/api/consultations", new CreateConsultationRequest(
            "Lê Văn An", "0987654321", "Massage trị liệu", "Tư vấn gói 60 phút"));
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<CreateConsultationResponse>();
        Assert.NotNull(body?.Item);
        var id = body!.Item!.Id;

        var login = await (await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest("admin", "OsakaSpa@2026")))
            .Content.ReadFromJsonAsync<LoginResponse>();

        using var req = new HttpRequestMessage(HttpMethod.Patch, $"/api/admin/consultations/{id}/handled");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", login!.Token);
        req.Content = JsonContent.Create(new UpdateHandledRequest(true));
        var patchRes = await _client.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, patchRes.StatusCode);
        var updated = await patchRes.Content.ReadFromJsonAsync<ConsultationDto>();
        Assert.True(updated!.Handled);
    }

    private async Task<LoginResponse> LoginAsAsync(string username, string password)
    {
        var res = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest(username, password));
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var login = await res.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.NotNull(login);
        return login!;
    }

    private static HttpRequestMessage Authed(HttpMethod method, string url, string token, object? body = null)
    {
        var req = new HttpRequestMessage(method, url);
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        if (body is not null) req.Content = JsonContent.Create(body);
        return req;
    }

    [Fact]
    public async Task BranchAdmin_OnlySeesOwnBranch_AndCannotManageAccountsOrOtherBranches()
    {
        var date = FutureIsoDate(6);

        // Customer books at Nghĩa Tân and Lĩnh Nam
        var ntCreated = await (await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
            "Phạm Thu Hà", "0911223344", null, 1, "nghia-tan", "tl-chan-nu", date, "10:00", null)))
            .Content.ReadFromJsonAsync<CreateBookingResponse>();
        var lnCreated = await (await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
            "Trần Đức Nam", "0911223355", null, 1, "linh-nam", "tl-chan-nu", date, "10:00", null)))
            .Content.ReadFromJsonAsync<CreateBookingResponse>();
        Assert.NotNull(ntCreated?.Booking);
        Assert.NotNull(lnCreated?.Booking);

        // Customer submits branch-specific consultations
        var ntConsult = await (await _client.PostAsJsonAsync("/api/consultations", new CreateConsultationRequest(
            "Ngô Minh Tâm", "0933112233", "Gội đầu dưỡng sinh", "Tư vấn Nghĩa Tân", "nghia-tan")))
            .Content.ReadFromJsonAsync<CreateConsultationResponse>();
        var lnConsult = await (await _client.PostAsJsonAsync("/api/consultations", new CreateConsultationRequest(
            "Bùi Lan Anh", "0933112244", "Massage body", "Tư vấn Lĩnh Nam", "linh-nam")))
            .Content.ReadFromJsonAsync<CreateConsultationResponse>();
        Assert.NotNull(ntConsult?.Item);
        Assert.NotNull(lnConsult?.Item);

        // Login as BranchAdmin for Nghĩa Tân
        var ntLogin = await LoginAsAsync("nghiatan", "NghiaTan@2026");
        Assert.Equal("BranchAdmin", ntLogin.Role);
        Assert.Equal("nghia-tan", ntLogin.BranchId);

        // Attempting to filter ?branch=linh-nam must still be locked to nghia-tan
        var listRes = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/bookings?branch=linh-nam", ntLogin.Token));
        Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
        var list = await listRes.Content.ReadFromJsonAsync<List<BookingDto>>();
        Assert.NotNull(list);
        Assert.Contains(list!, b => b.Id == ntCreated!.Booking!.Id);
        Assert.DoesNotContain(list!, b => b.Id == lnCreated!.Booking!.Id);
        Assert.All(list!, b => Assert.Equal("nghia-tan", b.BranchId));

        // BranchAdmin can confirm own branch booking
        var ownPatch = await _client.SendAsync(Authed(
            HttpMethod.Patch, $"/api/admin/bookings/{ntCreated!.Booking!.Id}/status", ntLogin.Token, new UpdateStatusRequest("confirmed")));
        Assert.Equal(HttpStatusCode.OK, ownPatch.StatusCode);

        // BranchAdmin gets 403 updating another branch's booking
        var crossPatch = await _client.SendAsync(Authed(
            HttpMethod.Patch, $"/api/admin/bookings/{lnCreated!.Booking!.Id}/status", ntLogin.Token, new UpdateStatusRequest("confirmed")));
        Assert.Equal(HttpStatusCode.Forbidden, crossPatch.StatusCode);

        // BranchAdmin only sees Nghĩa Tân or global consultations
        var csRes = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/consultations", ntLogin.Token));
        var csList = await csRes.Content.ReadFromJsonAsync<List<ConsultationDto>>();
        Assert.Contains(csList!, c => c.Id == ntConsult!.Item!.Id);
        Assert.DoesNotContain(csList!, c => c.Id == lnConsult!.Item!.Id);

        // BranchAdmin gets 403 on SuperAdmin-only account & branch config endpoints
        var accountsRes = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/accounts", ntLogin.Token));
        Assert.Equal(HttpStatusCode.Forbidden, accountsRes.StatusCode);

        var branchUpdateRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            "/api/admin/branches/nghia-tan",
            ntLogin.Token,
            new UpdateBranchConfigRequest("Cơ sở Nghĩa Tân", "Nghĩa Tân", "Địa chỉ", "0912110729", "08:30 - 21:00", 7)));
        Assert.Equal(HttpStatusCode.Forbidden, branchUpdateRes.StatusCode);
    }

    [Fact]
    public async Task SuperAdmin_ManagesBranchAccountsAndBranchConfig()
    {
        var super = await LoginAsAsync("admin", "OsakaSpa@2026");
        Assert.Equal("SuperAdmin", super.Role);
        Assert.Null(super.BranchId);

        // 1. Seeded accounts contain admin + 3 branch accounts
        var listRes = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/accounts", super.Token));
        Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
        var accounts = await listRes.Content.ReadFromJsonAsync<List<AdminUserDto>>();
        Assert.NotNull(accounts);
        Assert.Contains(accounts!, a => a.Username == "admin" && a.Role == "SuperAdmin");
        Assert.Contains(accounts!, a => a.Username == "nghiatan" && a.BranchId == "nghia-tan");
        Assert.Contains(accounts!, a => a.Username == "linhnam" && a.BranchId == "linh-nam");
        Assert.Contains(accounts!, a => a.Username == "phudo" && a.BranchId == "phu-do");

        // 2. Create a new BranchAdmin for Phú Đô
        var createRes = await _client.SendAsync(Authed(
            HttpMethod.Post,
            "/api/admin/accounts",
            super.Token,
            new CreateAdminAccountRequest("letan_phudo", "Secret@2026", "Lễ tân Phú Đô 2", "BranchAdmin", "phu-do")));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<AdminUserDto>();
        Assert.NotNull(created);
        Assert.Equal("phu-do", created!.BranchId);

        // 3. New account can log in
        var newLogin = await LoginAsAsync("letan_phudo", "Secret@2026");
        Assert.Equal("BranchAdmin", newLogin.Role);
        Assert.Equal("phu-do", newLogin.BranchId);

        // 4. Lock account -> login fails with 401
        var lockRes = await _client.SendAsync(Authed(
            HttpMethod.Patch,
            $"/api/admin/accounts/{created.Id}",
            super.Token,
            new UpdateAdminAccountRequest(null, null, null, false, null)));
        Assert.Equal(HttpStatusCode.OK, lockRes.StatusCode);
        var lockedLogin = await _client.PostAsJsonAsync("/api/auth/login", new LoginRequest("letan_phudo", "Secret@2026"));
        Assert.Equal(HttpStatusCode.Unauthorized, lockedLogin.StatusCode);

        // 5. Cannot delete self
        var selfAccount = accounts!.First(a => a.Username == "admin");
        var selfDel = await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/accounts/{selfAccount.Id}", super.Token));
        Assert.Equal(HttpStatusCode.BadRequest, selfDel.StatusCode);

        // 6. Delete created branch account
        var delRes = await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/accounts/{created.Id}", super.Token));
        Assert.Equal(HttpStatusCode.OK, delRes.StatusCode);

        // 7. Update branch config & restore original capacity
        var catalogBefore = await _client.GetFromJsonAsync<CatalogDto>("/api/catalog");
        var phuDo = catalogBefore!.Branches.First(b => b.Id == "phu-do");
        var putRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            "/api/admin/branches/phu-do",
            super.Token,
            new UpdateBranchConfigRequest(phuDo.Name, phuDo.ShortName, phuDo.Address, phuDo.Phone, phuDo.Hours, 7)));
        Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);
        var updatedBranch = await putRes.Content.ReadFromJsonAsync<BranchDto>();
        Assert.Equal(7, updatedBranch!.Capacity);

        // Restore capacity back to original value
        var restoreRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            "/api/admin/branches/phu-do",
            super.Token,
            new UpdateBranchConfigRequest(phuDo.Name, phuDo.ShortName, phuDo.Address, phuDo.Phone, phuDo.Hours, phuDo.Capacity)));
        Assert.Equal(HttpStatusCode.OK, restoreRes.StatusCode);
    }

    [Fact]
    public async Task OrderNotificationHub_RoutesLiveEventsByBranchScope()
    {
        var hub = new OrderNotificationHub();
        var (superId, superReader) = hub.Subscribe(null);
        var (ntId, ntReader) = hub.Subscribe("nghia-tan");
        var (lnId, lnReader) = hub.Subscribe("linh-nam");

        try
        {
            var bookingEvt = new OrderStreamEvent(
                "booking.created",
                "nghia-tan",
                new BookingDto("OSK-TEST-1", "Nguyễn A", "0912345678", null, 1, "nghia-tan", "tl-chan-nu", "2026-12-25", "14:00", 60, null, 250_000, "pending", DateTimeOffset.UtcNow.ToString("O")),
                null,
                DateTimeOffset.UtcNow.ToString("O"));
            hub.Publish(bookingEvt);

            Assert.True(superReader.TryRead(out var sEvt));
            Assert.Equal("OSK-TEST-1", sEvt!.Booking!.Id);

            Assert.True(ntReader.TryRead(out var nEvt));
            Assert.Equal("OSK-TEST-1", nEvt!.Booking!.Id);

            Assert.False(lnReader.TryRead(out _));

            // Global consultation (branchId = null) reaches all subscribers
            var globalConsult = new OrderStreamEvent(
                "consultation.created",
                null,
                null,
                new ConsultationDto("TV-TEST-1", "Khách Tư Vấn", "0988776655", "Massage", null, null, DateTimeOffset.UtcNow.ToString("O"), false),
                DateTimeOffset.UtcNow.ToString("O"));
            hub.Publish(globalConsult);

            Assert.True(superReader.TryRead(out _));
            Assert.True(ntReader.TryRead(out _));
            Assert.True(lnReader.TryRead(out _));
        }
        finally
        {
            hub.Unsubscribe(superId);
            hub.Unsubscribe(ntId);
            hub.Unsubscribe(lnId);
        }

        // Verify live HTTP SSE stream delivers booking.created immediately to authorized admin
        var ntLogin = await LoginAsAsync("nghiatan", "NghiaTan@2026");
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        using var streamReq = Authed(HttpMethod.Get, "/api/admin/stream", ntLogin.Token);
        using var streamRes = await _client.SendAsync(streamReq, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        Assert.Equal(HttpStatusCode.OK, streamRes.StatusCode);

        using var reader = new StreamReader(await streamRes.Content.ReadAsStreamAsync(cts.Token));
        var firstLine = await reader.ReadLineAsync(cts.Token);
        Assert.Equal("event: connected", firstLine);

        // Drain connected data + blank line
        await reader.ReadLineAsync(cts.Token);
        await reader.ReadLineAsync(cts.Token);

        // Trigger a new customer booking for Nghĩa Tân
        var date = FutureIsoDate(9);
        var bookingRes = await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
            "Đỗ Thị Mai", "0912888999", null, 1, "nghia-tan", "tl-chan-nu", date, "11:00", null), cts.Token);
        Assert.Equal(HttpStatusCode.Created, bookingRes.StatusCode);
        var created = await bookingRes.Content.ReadFromJsonAsync<CreateBookingResponse>(cts.Token);

        var evtLine = await reader.ReadLineAsync(cts.Token);
        var dataLine = await reader.ReadLineAsync(cts.Token);
        Assert.Equal("event: order", evtLine);
        Assert.Contains(created!.Booking!.Id, dataLine!);
    }

    [Fact]
    public async Task AdminArticles_CreateUpdateDelete_WithHeading1AndHeading2()
    {
        var login = await LoginAsAsync("admin", "OsakaSpa@2026");

        var bodyJson = System.Text.Json.JsonDocument.Parse("""
            [
              { "type": "h1", "text": "Tổng quan liệu pháp dưỡng sinh" },
              { "type": "h2", "text": "Bước 1: Thư giãn thảo dược" },
              { "type": "p", "text": "Ngâm chân nước ấm giúp lưu thông khí huyết." },
              { "type": "ul", "items": ["Thư giãn 15 phút", "Uống trà gừng ấm"] }
            ]
            """).RootElement;

        // 1. Create article
        var createRes = await _client.SendAsync(Authed(
            HttpMethod.Post,
            "/api/admin/articles",
            login.Token,
            new SaveArticleRequest(
                null,
                "Nghệ thuật dưỡng sinh Nhật Bản",
                null,
                null,
                null,
                "Sống khỏe",
                "2026-12-17",
                "Quản trị tổng",
                bodyJson)));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(created);
        Assert.Equal("nghe-thuat-duong-sinh-nhat-ban", created!.Slug);
        Assert.Equal(4, created.Body.GetArrayLength());
        Assert.Equal("h1", created.Body[0].GetProperty("type").GetString());
        Assert.Equal("h2", created.Body[1].GetProperty("type").GetString());

        // 2. Public article endpoint serves it immediately
        var fetched = await _client.GetFromJsonAsync<ArticleDto>($"/api/articles/{created.Slug}");
        Assert.NotNull(fetched);
        Assert.Equal("Tổng quan liệu pháp dưỡng sinh", fetched!.Body[0].GetProperty("text").GetString());

        // 3. Edit headings (change H2 -> H1 and add new H2)
        var updatedBody = System.Text.Json.JsonDocument.Parse("""
            [
              { "type": "h1", "text": "Tiêu đề Heading 1 đã cập nhật" },
              { "type": "h2", "text": "Tiêu đề Heading 2 mới" },
              { "type": "p", "text": "Nội dung đã cập nhật." }
            ]
            """).RootElement;

        var updateRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            $"/api/admin/articles/{created.Slug}",
            login.Token,
            new SaveArticleRequest(
                created.Slug,
                "Nghệ thuật dưỡng sinh Nhật Bản (Bản mới)",
                "Mô tả ngắn cập nhật",
                "/assets/figma/49865ece99eaa886.png",
                null,
                "Sống khỏe",
                "2026-12-17",
                "Osaka Spa",
                updatedBody)));
        Assert.Equal(HttpStatusCode.OK, updateRes.StatusCode);
        var updated = await updateRes.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal("Tiêu đề Heading 1 đã cập nhật", updated!.Body[0].GetProperty("text").GetString());
        Assert.Equal("Tiêu đề Heading 2 mới", updated.Body[1].GetProperty("text").GetString());

        // 4. Delete article
        var delRes = await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/articles/{created.Slug}", login.Token));
        Assert.Equal(HttpStatusCode.OK, delRes.StatusCode);

        var afterDel = await _client.GetAsync($"/api/articles/{created.Slug}");
        Assert.Equal(HttpStatusCode.NotFound, afterDel.StatusCode);
    }

    [Fact]
    public async Task EmailSettings_BranchNotificationAndCustomerConfirmationFlow()
    {
        var ntLogin = await LoginAsAsync("nghiatan", "NghiaTan@2026");
        var forbidden = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/email-settings", ntLogin.Token));
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);

        var super = await LoginAsAsync("admin", "OsakaSpa@2026");
        var emailService = _factory.Services.GetRequiredService<EmailService>();

        // 1. Configure SMTP & per-branch order receiver emails
        var putRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            "/api/admin/email-settings",
            super.Token,
            new UpdateEmailSettingsRequest(
                Enabled: true,
                SmtpHost: "smtp.gmail.com",
                SmtpPort: 587,
                UseSsl: true,
                Username: "osakaspavn@gmail.com",
                Password: "app-password-1234",
                ClearPassword: false,
                FromEmail: "osakaspavn@gmail.com",
                FromName: "Osaka Spa",
                AdminNotificationEmail: "boss@osakaspa.vn",
                SiteUrl: "http://localhost:5173",
                SendCustomerOnCreate: true,
                SendCustomerOnConfirm: true,
                SendCustomerOnCancel: true,
                SendAdminOnNewOrder: true,
                BranchEmails: new Dictionary<string, string?>
                {
                    ["nghia-tan"] = "nt-orders@osakaspa.vn",
                    ["linh-nam"] = "ln-orders@osakaspa.vn",
                    ["phu-do"] = "pd-orders@osakaspa.vn",
                })));
        Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);
        var saved = await putRes.Content.ReadFromJsonAsync<EmailSettingsDto>();
        Assert.NotNull(saved);
        Assert.True(saved!.Enabled);
        Assert.True(saved.HasPassword);
        Assert.Contains(saved.BranchEmails, b => b.BranchId == "nghia-tan" && b.NotificationEmail == "nt-orders@osakaspa.vn");

        // 2. Test SMTP email endpoint
        var testRes = await _client.SendAsync(Authed(
            HttpMethod.Post,
            "/api/admin/email-settings/test",
            super.Token,
            new TestEmailRequest("tester@example.com")));
        Assert.Equal(HttpStatusCode.OK, testRes.StatusCode);
        Assert.Contains(_factory.EmailTransport.Sent, m => m.ToEmail == "tester@example.com" && m.Subject.Contains("Kiểm tra"));

        // 3. Customer creates a Nghĩa Tân booking with email -> notifies branch email, superadmin email, and customer
        var date = FutureIsoDate(11);
        var createRes = await _client.PostAsJsonAsync("/api/bookings", new CreateBookingRequest(
            "Vũ Hải Yến", "0912999888", "yen.customer@example.com", 2, "nghia-tan", "tl-co-vai-gay-nu", date, "13:00", "Gần cửa sổ"));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<CreateBookingResponse>();
        var bookingId = created!.Booking!.Id;

        await emailService.WaitForPendingDispatchesAsync();

        Assert.Contains(_factory.EmailTransport.Sent, m => m.ToEmail == "nt-orders@osakaspa.vn" && m.Subject.Contains(bookingId));
        Assert.Contains(_factory.EmailTransport.Sent, m => m.ToEmail == "boss@osakaspa.vn" && m.Subject.Contains(bookingId));
        Assert.Contains(_factory.EmailTransport.Sent, m => m.ToEmail == "yen.customer@example.com" && m.Subject.Contains("Tiếp nhận"));

        // 4. BranchAdmin confirms order -> automatically sends official confirmation email to customer
        var confirmRes = await _client.SendAsync(Authed(
            HttpMethod.Patch,
            $"/api/admin/bookings/{bookingId}/status",
            ntLogin.Token,
            new UpdateStatusRequest("confirmed")));
        Assert.Equal(HttpStatusCode.OK, confirmRes.StatusCode);
        await emailService.WaitForPendingDispatchesAsync();

        Assert.Contains(_factory.EmailTransport.Sent, m => m.ToEmail == "yen.customer@example.com" && m.Subject.Contains("Xác nhận lịch hẹn"));

        // 5. Manual resend confirmation email endpoint works
        var resendRes = await _client.SendAsync(Authed(
            HttpMethod.Post,
            $"/api/admin/bookings/{bookingId}/send-confirmation-email",
            ntLogin.Token));
        Assert.Equal(HttpStatusCode.OK, resendRes.StatusCode);

        // 6. Email logs recorded in DB and scoped to branch
        var logsRes = await _client.SendAsync(Authed(HttpMethod.Get, $"/api/admin/email-logs?bookingId={bookingId}", ntLogin.Token));
        Assert.Equal(HttpStatusCode.OK, logsRes.StatusCode);
        var logs = await logsRes.Content.ReadFromJsonAsync<List<EmailLogDto>>();
        Assert.NotNull(logs);
        Assert.True(logs!.Count >= 4);
        Assert.All(logs, l => Assert.Equal("sent", l.Status));

        // Restore Enabled = false so other tests remain unaffected
        await _client.SendAsync(Authed(
            HttpMethod.Put,
            "/api/admin/email-settings",
            super.Token,
            new UpdateEmailSettingsRequest(
                false, "smtp.gmail.com", 587, true, "", null, true,
                "osakaspavn@gmail.com", "Osaka Spa", "osakaspavn@gmail.com", "http://localhost:5173",
                true, true, true, true, null)));
    }

    [Fact]
    public async Task SuperAdminCms_ManagesTreatmentsPromotionsTestimonialsFaqsAndSiteConfig()
    {
        var nt = await LoginAsAsync("nghiatan", "NghiaTan@2026");
        var forbid = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/site-config", nt.Token));
        Assert.Equal(HttpStatusCode.Forbidden, forbid.StatusCode);

        var super = await LoginAsAsync("admin", "OsakaSpa@2026");

        // 1. Treatment CRUD
        var trCreate = await _client.SendAsync(Authed(
            HttpMethod.Post, "/api/admin/treatments", super.Token,
            new SaveTreatmentRequest(null, "massage-tri-lieu", "Trị liệu thảo dược VIP", 90, 450_000, "nu", "Liệu trình thử nghiệm", null, null, true)));
        Assert.Equal(HttpStatusCode.Created, trCreate.StatusCode);
        var tr = await trCreate.Content.ReadFromJsonAsync<TreatmentDto>();
        Assert.NotNull(tr);
        Assert.Equal(450_000, tr!.Price);

        var trPut = await _client.SendAsync(Authed(
            HttpMethod.Put, $"/api/admin/treatments/{tr.Id}", super.Token,
            new SaveTreatmentRequest(tr.Id, "massage-tri-lieu", "Trị liệu thảo dược VIP", 90, 490_000, "nu", "Đã cập nhật giá", null, null, true)));
        Assert.Equal(HttpStatusCode.OK, trPut.StatusCode);
        Assert.Equal(490_000, (await trPut.Content.ReadFromJsonAsync<TreatmentDto>())!.Price);

        // Verify exact frontend JSON shape (omitting optional id and imagePos fields)
        using (var rawReq = new HttpRequestMessage(HttpMethod.Put, $"/api/admin/treatments/{tr.Id}"))
        {
            rawReq.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", super.Token);
            rawReq.Content = new StringContent(
                """{"categoryId":"massage-tri-lieu","name":"Trị liệu thảo dược VIP","duration":90,"price":520000,"gender":null,"description":"Giá mới","image":"/assets/figma/3ec53f93585a4540.png","popular":true}""",
                System.Text.Encoding.UTF8,
                "application/json");
            var rawRes = await _client.SendAsync(rawReq);
            Assert.Equal(HttpStatusCode.OK, rawRes.StatusCode);
            Assert.Equal(520_000, (await rawRes.Content.ReadFromJsonAsync<TreatmentDto>())!.Price);
        }

        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/treatments/{tr.Id}", super.Token))).StatusCode);

        // 2. Promotion CRUD
        var prCreate = await _client.SendAsync(Authed(
            HttpMethod.Post, "/api/admin/promotions", super.Token,
            new SavePromotionRequest(null, "Ưu đãi mùa xuân", "Giảm sâu cuối tuần", null, 35, "2027-05-01", ["massage-body"], ["Áp dụng toàn hệ thống"])));
        Assert.Equal(HttpStatusCode.Created, prCreate.StatusCode);
        var pr = await prCreate.Content.ReadFromJsonAsync<PromotionDto>();
        Assert.Equal(35, pr!.DiscountPercent);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/promotions/{pr.Id}", super.Token))).StatusCode);

        // 3. Testimonial CRUD
        var rvCreate = await _client.SendAsync(Authed(
            HttpMethod.Post, "/api/admin/testimonials", super.Token,
            new SaveTestimonialRequest(null, "Chị Linh", "Ba Đình, Hà Nội", 5, "Dịch vụ tuyệt vời, không gian thư giãn.", null, null, null)));
        Assert.Equal(HttpStatusCode.Created, rvCreate.StatusCode);
        var rv = await rvCreate.Content.ReadFromJsonAsync<TestimonialDto>();
        Assert.Equal("Chị Linh", rv!.Name);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/testimonials/{rv.Id}", super.Token))).StatusCode);

        // 4. FAQ CRUD
        var fqCreate = await _client.SendAsync(Authed(
            HttpMethod.Post, "/api/admin/faqs", super.Token,
            new SaveFaqRequest("Có chỗ đỗ xe ô tô không?", "Cả 3 cơ sở đều có bãi đỗ xe rộng rãi miễn phí.")));
        Assert.Equal(HttpStatusCode.Created, fqCreate.StatusCode);
        var fq = await fqCreate.Content.ReadFromJsonAsync<FaqDto>();
        Assert.True(fq!.Id > 0);
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/faqs/{fq.Id}", super.Token))).StatusCode);

        // 5. SiteConfig update reflects in public /api/catalog
        var originalCfg = await (await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/site-config", super.Token)))
            .Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();

        var customCfg = System.Text.Json.JsonDocument.Parse("""
            {
              "site": { "name": "OSAKA SPA", "slogan": "Dưỡng sinh chuẩn Nhật", "hotline": "0999 888 777", "hotlineRaw": "0999888777", "email": "hi@osakaspa.vn", "hours": "08:30 - 21:00", "copyright": "Osaka Spa" }
            }
            """).RootElement;

        var putCfg = await _client.SendAsync(Authed(HttpMethod.Put, "/api/admin/site-config", super.Token, customCfg));
        Assert.Equal(HttpStatusCode.OK, putCfg.StatusCode);

        var catalog = await _client.GetFromJsonAsync<CatalogDto>("/api/catalog");
        Assert.True(catalog!.SiteConfig.HasValue);
        Assert.Equal("0999 888 777", catalog.SiteConfig!.Value.GetProperty("site").GetProperty("hotline").GetString());

        // Restore original config
        await _client.SendAsync(Authed(HttpMethod.Put, "/api/admin/site-config", super.Token, originalCfg));
    }

    [Fact]
    public async Task MediaLibrary_Upload_Serve_List_Rename_Delete_And_RejectsNonImages()
    {
        var super = await LoginAsAsync("admin", "OsakaSpa@2026");

        // Valid 1x1 PNG header bytes
        byte[] pngBytes =
        [
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
            0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
            0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
            0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
            0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
            0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00,
            0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
            0x42, 0x60, 0x82
        ];

        // 1. Reject non-image spoofed payload
        using (var badForm = new MultipartFormDataContent())
        {
            var badFile = new ByteArrayContent("<html>not an image</html>"u8.ToArray());
            badFile.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("image/png");
            badForm.Add(badFile, "file", "fake.png");
            using var badReq = new HttpRequestMessage(HttpMethod.Post, "/api/admin/media") { Content = badForm };
            badReq.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", super.Token);
            var badRes = await _client.SendAsync(badReq);
            Assert.Equal(HttpStatusCode.BadRequest, badRes.StatusCode);
        }

        // 2. Upload valid PNG
        MediaAssetDto? uploaded;
        using (var form = new MultipartFormDataContent())
        {
            var fc = new ByteArrayContent(pngBytes);
            fc.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue("image/png");
            form.Add(fc, "file", "spa-room.png");
            form.Add(new StringContent("Phòng trị liệu VIP"), "title");
            form.Add(new StringContent("services"), "folder");
            form.Add(new StringContent("1200"), "width");
            form.Add(new StringContent("800"), "height");

            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/admin/media") { Content = form };
            req.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", super.Token);
            var res = await _client.SendAsync(req);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            uploaded = await res.Content.ReadFromJsonAsync<MediaAssetDto>();
        }

        Assert.NotNull(uploaded);
        Assert.Equal("Phòng trị liệu VIP", uploaded!.Title);
        Assert.Equal("services", uploaded.Folder);
        Assert.StartsWith("/api/media/med-", uploaded.Url);

        // 3. Public GET returns bytes + ETag 304 support
        var pubRes = await _client.GetAsync(uploaded.Url);
        Assert.Equal(HttpStatusCode.OK, pubRes.StatusCode);
        Assert.Equal("image/png", pubRes.Content.Headers.ContentType?.MediaType);
        var fetched = await pubRes.Content.ReadAsByteArrayAsync();
        Assert.Equal(pngBytes, fetched);
        var etag = pubRes.Headers.ETag?.Tag;
        Assert.False(string.IsNullOrWhiteSpace(etag));

        using var cachedReq = new HttpRequestMessage(HttpMethod.Get, uploaded.Url);
        cachedReq.Headers.TryAddWithoutValidation("If-None-Match", etag!);
        var cachedRes = await _client.SendAsync(cachedReq);
        Assert.Equal(HttpStatusCode.NotModified, cachedRes.StatusCode);

        // 4. List & rename
        var listRes = await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/media?folder=services", super.Token));
        Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);
        var items = await listRes.Content.ReadFromJsonAsync<List<MediaAssetDto>>();
        Assert.Contains(items!, x => x.Id == uploaded.Id);

        var renameRes = await _client.SendAsync(Authed(
            HttpMethod.Put, $"/api/admin/media/{uploaded.Id}", super.Token,
            new UpdateMediaAssetRequest("Phòng VIP cập nhật", "space")));
        Assert.Equal(HttpStatusCode.OK, renameRes.StatusCode);
        var renamed = await renameRes.Content.ReadFromJsonAsync<MediaAssetDto>();
        Assert.Equal("Phòng VIP cập nhật", renamed!.Title);
        Assert.Equal("space", renamed.Folder);

        // 5. Delete
        var delRes = await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/media/{uploaded.Id}", super.Token));
        Assert.Equal(HttpStatusCode.OK, delRes.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync(uploaded.Url)).StatusCode);
    }

    [Fact]
    public async Task AdminArticles_RichHtml_SanitizesXss_HonorsVisibilityFlags_AndSeoMeta()
    {
        var login = await LoginAsAsync("admin", "OsakaSpa@2026");
        var emptyBody = System.Text.Json.JsonDocument.Parse("[]").RootElement;

        // 1. Create article with rich HTML (including dangerous script/onclick that must be stripped) + IsActive=false + SEO meta
        var createRes = await _client.SendAsync(Authed(
            HttpMethod.Post,
            "/api/admin/articles",
            login.Token,
            new SaveArticleRequest(
                Slug: "bi-quyet-cham-da-mua-dong",
                Title: "Bí quyết chăm da mùa đông chuẩn Nhật",
                Excerpt: "Hướng dẫn giữ ẩm sâu cho làn da hanh khô.",
                Image: "/assets/figma/b6776fcb410ebdce.png",
                ImagePos: null,
                Category: "Chăm sóc da",
                Date: "2026-12-18",
                Author: "Osaka Spa",
                Body: emptyBody,
                ContentHtml: "<h2>Quy trình 3 bước</h2><p onclick=\"alert(1)\">Dưỡng ẩm chuyên sâu <strong>mỗi ngày</strong>.</p><script>evil()</script><a href=\"javascript:alert(2)\">Bad</a><iframe src=\"https://www.youtube.com/embed/dQw4w9WgXcQ\"></iframe><iframe src=\"https://evil.example/x\"></iframe>",
                IsActive: false,
                ShowOnHome: false,
                MetaTitle: "Chăm da mùa đông | Osaka Spa",
                MetaDescription: "Bí quyết dưỡng ẩm chuyên sâu chuẩn Nhật tại Osaka Spa.")));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var created = await createRes.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.NotNull(created);
        Assert.Equal("bi-quyet-cham-da-mua-dong", created!.Slug);
        Assert.False(created.IsActive);
        Assert.False(created.ShowOnHome);
        Assert.Equal("Chăm da mùa đông | Osaka Spa", created.MetaTitle);
        Assert.Equal("Bí quyết dưỡng ẩm chuyên sâu chuẩn Nhật tại Osaka Spa.", created.MetaDescription);
        Assert.Contains("<h2>Quy trình 3 bước</h2>", created.ContentHtml!);
        Assert.DoesNotContain("<script", created.ContentHtml!, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("onclick=", created.ContentHtml!, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("javascript:", created.ContentHtml!, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("youtube.com/embed/dQw4w9WgXcQ", created.ContentHtml!);
        Assert.DoesNotContain("evil.example", created.ContentHtml!);

        // 2. Inactive article is hidden from public endpoints, visible in admin list
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/articles/{created.Slug}")).StatusCode);
        var publicList = await _client.GetFromJsonAsync<List<ArticleDto>>("/api/articles");
        Assert.DoesNotContain(publicList!, a => a.Slug == created.Slug);
        var adminList = await (await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/articles", login.Token)))
            .Content.ReadFromJsonAsync<List<ArticleDto>>();
        Assert.Contains(adminList!, a => a.Slug == created.Slug && !a.IsActive);

        // 3. Toggle flags via PATCH -> becomes publicly visible & ShowOnHome=true
        var patchRes = await _client.SendAsync(Authed(
            HttpMethod.Patch,
            $"/api/admin/articles/{created.Slug}/flags",
            login.Token,
            new PatchArticleFlagsRequest(IsActive: true, ShowOnHome: true)));
        Assert.Equal(HttpStatusCode.OK, patchRes.StatusCode);
        var patched = await patchRes.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.True(patched!.IsActive);
        Assert.True(patched.ShowOnHome);

        var pubFetched = await _client.GetFromJsonAsync<ArticleDto>($"/api/articles/{created.Slug}");
        Assert.Equal("Chăm da mùa đông | Osaka Spa", pubFetched!.MetaTitle);

        // 4. Rename slug via PUT
        var putRes = await _client.SendAsync(Authed(
            HttpMethod.Put,
            $"/api/admin/articles/{created.Slug}",
            login.Token,
            new SaveArticleRequest(
                Slug: "cham-da-mua-dong-nhat-ban",
                Title: "Bí quyết chăm da mùa đông chuẩn Nhật",
                Excerpt: "Hướng dẫn giữ ẩm sâu.",
                Image: "/assets/figma/b6776fcb410ebdce.png",
                ImagePos: null,
                Category: "Chăm sóc da",
                Date: "2026-12-18",
                Author: "Osaka Spa",
                Body: emptyBody,
                ContentHtml: "<h1>Tiêu đề mới</h1><p>Đã đổi URL slug.</p>",
                IsActive: true,
                ShowOnHome: false,
                MetaTitle: "SEO Mới",
                MetaDescription: "Mô tả SEO mới.")));
        Assert.Equal(HttpStatusCode.OK, putRes.StatusCode);
        var renamed = await putRes.Content.ReadFromJsonAsync<ArticleDto>();
        Assert.Equal("cham-da-mua-dong-nhat-ban", renamed!.Slug);
        Assert.False(renamed.ShowOnHome);
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"/api/articles/{created.Slug}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await _client.GetAsync($"/api/articles/{renamed.Slug}")).StatusCode);

        // Cleanup
        Assert.Equal(HttpStatusCode.OK, (await _client.SendAsync(Authed(HttpMethod.Delete, $"/api/admin/articles/{renamed.Slug}", login.Token))).StatusCode);
    }

    [Fact]
    public async Task SuperAdmin_UpdatesBranchImage_ServiceHeroBanner_AndSiteBannersGallery()
    {
        var super = await LoginAsAsync("admin", "OsakaSpa@2026");

        var catalogBefore = await _client.GetFromJsonAsync<CatalogDto>("/api/catalog");
        var nt = catalogBefore!.Branches.First(b => b.Id == "nghia-tan");
        var svc = catalogBefore.Services.First(s => s.Slug == "massage-tri-lieu");

        // 1. Update branch image
        var customBranchImg = "/api/media/med-branch-custom";
        var putBranch = await _client.SendAsync(Authed(
            HttpMethod.Put,
            $"/api/admin/branches/{nt.Id}",
            super.Token,
            new UpdateBranchConfigRequest(nt.Name, nt.ShortName, nt.Address, nt.Phone, nt.Hours, nt.Capacity, nt.NotificationEmail, customBranchImg)));
        Assert.Equal(HttpStatusCode.OK, putBranch.StatusCode);
        var updatedBranch = await putBranch.Content.ReadFromJsonAsync<BranchDto>();
        Assert.Equal(customBranchImg, updatedBranch!.Image);

        // 2. Update service landing hero banner image
        var customHeroImg = "/api/media/med-service-hero";
        var putSvc = await _client.SendAsync(Authed(
            HttpMethod.Put,
            $"/api/admin/services/{svc.Slug}",
            super.Token,
            new UpdateServiceCategoryRequest(svc.Name, svc.TabLabel, svc.ShortDesc, svc.CardImage, svc.CardImagePos, svc.Featured, customHeroImg)));
        Assert.Equal(HttpStatusCode.OK, putSvc.StatusCode);
        var updatedSvc = await putSvc.Content.ReadFromJsonAsync<ServiceLandingDto>();
        Assert.Equal(customHeroImg, updatedSvc!.Hero.GetProperty("image").GetString());

        // 3. Save heroSlides, gallery, teamBanner.image & pageBanners in site-config
        var originalCfg = await (await _client.SendAsync(Authed(HttpMethod.Get, "/api/admin/site-config", super.Token)))
            .Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();

        var bannerCfg = System.Text.Json.JsonDocument.Parse("""
            {
              "heroSlides": [
                { "id": "slide-1", "kind": "image", "src": "/api/media/med-hero-1", "alt": "Banner Tết", "to": "/dich-vu" }
              ],
              "gallery": [
                { "id": "gal-1", "src": "/api/media/med-gal-1", "alt": "Phòng trị liệu mới" }
              ],
              "pageBanners": {
                "about": "/api/media/med-about",
                "services": "/api/media/med-services"
              }
            }
            """).RootElement;

        var putCfg = await _client.SendAsync(Authed(HttpMethod.Put, "/api/admin/site-config", super.Token, bannerCfg));
        Assert.Equal(HttpStatusCode.OK, putCfg.StatusCode);

        var catalogAfter = await _client.GetFromJsonAsync<CatalogDto>("/api/catalog");
        Assert.Equal(customBranchImg, catalogAfter!.Branches.First(b => b.Id == nt.Id).Image);
        Assert.Equal(customHeroImg, catalogAfter.Services.First(s => s.Slug == svc.Slug).Hero.GetProperty("image").GetString());
        Assert.Equal("/api/media/med-hero-1", catalogAfter.SiteConfig!.Value.GetProperty("heroSlides")[0].GetProperty("src").GetString());
        Assert.Equal("/api/media/med-gal-1", catalogAfter.SiteConfig!.Value.GetProperty("gallery")[0].GetProperty("src").GetString());
        Assert.Equal("/api/media/med-about", catalogAfter.SiteConfig!.Value.GetProperty("pageBanners").GetProperty("about").GetString());

        // Restore original values
        await _client.SendAsync(Authed(
            HttpMethod.Put, $"/api/admin/branches/{nt.Id}", super.Token,
            new UpdateBranchConfigRequest(nt.Name, nt.ShortName, nt.Address, nt.Phone, nt.Hours, nt.Capacity, nt.NotificationEmail, nt.Image)));
        await _client.SendAsync(Authed(
            HttpMethod.Put, $"/api/admin/services/{svc.Slug}", super.Token,
            new UpdateServiceCategoryRequest(svc.Name, svc.TabLabel, svc.ShortDesc, svc.CardImage, svc.CardImagePos, svc.Featured, svc.Hero.GetProperty("image").GetString())));
        await _client.SendAsync(Authed(HttpMethod.Put, "/api/admin/site-config", super.Token, originalCfg));
    }

    [Fact]
    public async Task Search_GenderFiltering_ExcludesFemaleTreatmentsForMen_AndConsultationValidatesPhone()
    {
        // 1. Search "dành cho nam" returns male/unisex treatments with ZERO female treatments
        var searchRes = await _client.GetFromJsonAsync<SearchResponseDto>("/api/search?q=d%C3%A0nh%20cho%20nam");
        Assert.NotNull(searchRes);
        Assert.NotEmpty(searchRes!.Treatments);
        Assert.DoesNotContain(searchRes.Treatments, t => t.Gender == "nu" || t.Id == "sd-tam-trang" || t.Id == "tl-co-vai-gay-nu");
        Assert.Equal("nam", searchRes.Treatments[0].Gender);

        // 2. Search "nữ" does NOT falsely match "nuôi dưỡng" or male treatments
        var nuRes = await _client.GetFromJsonAsync<SearchResponseDto>("/api/search?q=n%E1%BB%AF");
        Assert.NotNull(nuRes);
        Assert.DoesNotContain(nuRes!.Treatments, t => t.Gender == "nam");

        // 3. Consultation rejects invalid/empty phone with clear Vietnamese error
        var badConsult = await _client.PostAsJsonAsync("/api/consultations",
            new CreateConsultationRequest("Ngọc Hoa", "12345", "Massage trị liệu", null, "Cần tư vấn"));
        Assert.Equal(HttpStatusCode.BadRequest, badConsult.StatusCode);
        var badBody = await badConsult.Content.ReadFromJsonAsync<CreateConsultationResponse>();
        Assert.True(badBody!.Errors.ContainsKey("phone"));
    }
}
