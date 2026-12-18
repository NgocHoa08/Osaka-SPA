using Microsoft.Extensions.Configuration;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Tests;

public class BookingLogicTests
{
    private static readonly DateTime Now = new(2026, 12, 16, 10, 0, 0);

    private static BookingEntity Mk(string time = "10:00", int people = 1, int duration = 60, string status = "pending", string date = "2026-12-17") =>
        new()
        {
            Id = "OSK-TEST-0001",
            Name = "Test",
            Phone = "0912110729",
            People = people,
            BranchId = "phu-do",
            ServiceId = "tl-chan-nu",
            Date = date,
            Time = time,
            Duration = duration,
            Total = 250_000,
            Status = status,
            CreatedAt = DateTimeOffset.UtcNow,
        };

    private static readonly BranchEntity PhuDo = new() { Id = "phu-do", Name = "Cơ sở Phú Đô", Capacity = 5 };
    private static readonly TreatmentEntity NeckFemale = new() { Id = "tl-co-vai-gay-nu", Name = "Massage cổ, vai, gáy 60 phút - Nữ", Duration = 60, Price = 250_000 };

    [Theory]
    [InlineData("+84 912.110.729", "0912110729")]
    [InlineData("84912110729", "0912110729")]
    [InlineData("0912-110-729", "0912110729")]
    public void NormalizePhone_HandlesAllVnFormats(string raw, string expected)
    {
        Assert.Equal(expected, BookingLogic.NormalizePhone(raw));
    }

    [Theory]
    [InlineData("0912110729", true)]
    [InlineData("0381234567", true)]
    [InlineData("+84 386 123 456", true)]
    [InlineData("0212110729", false)]
    [InlineData("091211072", false)]
    [InlineData("abc", false)]
    public void IsValidPhone_ValidatesMobilePrefixes(string raw, bool expected)
    {
        Assert.Equal(expected, BookingLogic.IsValidPhone(raw));
    }

    [Fact]
    public void GetSlots_GeneratesCorrectWindowAndRespectsDuration()
    {
        var slots60 = BookingLogic.GetSlots("2026-12-17", 8, 60, 1, Now, []);
        Assert.Equal("08:30", slots60[0].Time);
        Assert.Equal("20:00", slots60[^1].Time);
        Assert.Equal(24, slots60.Count);
        Assert.All(slots60, s => Assert.True(s.Available));

        var slots120 = BookingLogic.GetSlots("2026-12-17", 8, 120, 1, Now, []);
        Assert.Equal("19:00", slots120[^1].Time);
    }

    [Fact]
    public void GetSlots_BlocksLeadTimeToday()
    {
        var slots = BookingLogic.GetSlots("2026-12-16", 8, 60, 1, Now, []);
        Assert.False(slots.First(s => s.Time == "10:30").Available);
        Assert.True(slots.First(s => s.Time == "11:00").Available);
    }

    [Fact]
    public void PeakOccupancy_HandlesOverlapsAndIgnoresCancelled()
    {
        var list = new[]
        {
            Mk(time: "10:00", people: 2),
            Mk(time: "10:30", people: 2),
            Mk(time: "11:30", people: 3),
            Mk(time: "10:00", people: 5, status: "cancelled"),
        };
        Assert.Equal(4, BookingLogic.PeakOccupancy(list, 600, 660));
        Assert.Equal(3, BookingLogic.PeakOccupancy(list, 660, 720));
    }

    [Fact]
    public void GetSlots_EnforcesCapacityAndPartySize()
    {
        var bookings = new[] { Mk(time: "15:00", people: 3) }; // capacity 5 -> 2 left
        var slots = BookingLogic.GetSlots("2026-12-17", 5, 60, 3, Now, bookings);
        var slot = slots.First(s => s.Time == "15:00");
        Assert.False(slot.Available);
        Assert.Equal(2, slot.Remaining);
        Assert.Equal("Chỉ còn 2 chỗ", slot.Reason);
    }

    [Fact]
    public void FirstAvailableDate_SkipsClosedToday()
    {
        var late = new DateTime(2026, 12, 16, 20, 30, 0);
        var next = BookingLogic.FirstAvailableDate(8, 60, 1, late, new Dictionary<string, List<BookingEntity>>());
        Assert.Equal("2026-12-17", next);
    }

    [Fact]
    public void CalcTotal_AppliesGroupDiscounts()
    {
        Assert.Equal((300_000, 0, 300_000, 0.0), BookingLogic.CalcTotal(300_000, 1));
        Assert.Equal((600_000, 30_000, 570_000, 0.05), BookingLogic.CalcTotal(300_000, 2));
        Assert.Equal((1_200_000, 120_000, 1_080_000, 0.10), BookingLogic.CalcTotal(300_000, 4));
    }

    [Fact]
    public void ValidateBooking_ReportsAllInvalidFields()
    {
        var req = new CreateBookingRequest("", "123", "bad", 0, "", "", "", "", null);
        var errs = BookingLogic.ValidateBooking(req, null, null, Now, []);
        Assert.Contains("name", errs.Keys);
        Assert.Contains("phone", errs.Keys);
        Assert.Contains("email", errs.Keys);
        Assert.Contains("people", errs.Keys);
        Assert.Contains("branchId", errs.Keys);
        Assert.Contains("serviceId", errs.Keys);
        Assert.Contains("date", errs.Keys);
        Assert.DoesNotContain("time", errs.Keys);
    }

    [Fact]
    public void ValidateBooking_AcceptsFlexibleBookingWithoutTime()
    {
        var req = new CreateBookingRequest("Nguyễn Thị Hoa", "0912 110 729", "hoa@osaka.vn", 2, "phu-do", "tl-co-vai-gay-nu", "2026-12-17", "", null);
        var errs = BookingLogic.ValidateBooking(req, PhuDo, NeckFemale, Now, []);
        Assert.Empty(errs);
        Assert.Equal(0, BookingLogic.PeakOccupancy([Mk(time: "", date: "2026-12-17", people: 2)], 600, 660));
        Assert.True(BookingLogic.CanCancel(Mk(time: "", date: "2026-12-17"), Now));
    }

    [Fact]
    public void ValidateBooking_AcceptsValidRequest()
    {
        var req = new CreateBookingRequest("Nguyễn Thị Hoa", "0912 110 729", "hoa@osaka.vn", 2, "phu-do", "tl-co-vai-gay-nu", "2026-12-17", "14:00", null);
        var errs = BookingLogic.ValidateBooking(req, PhuDo, NeckFemale, Now, []);
        Assert.Empty(errs);
    }

    [Fact]
    public void CanCancel_EnforcesTwoHourWindow()
    {
        Assert.False(BookingLogic.CanCancel(Mk(time: "11:30", date: "2026-12-16"), Now)); // 90 min
        Assert.True(BookingLogic.CanCancel(Mk(time: "12:00", date: "2026-12-16"), Now));  // 120 min
        Assert.False(BookingLogic.CanCancel(Mk(time: "15:00", date: "2026-12-16", status: "cancelled"), Now));
    }

    [Fact]
    public void TextSearch_RemovesDiacriticsAndRanksMatches()
    {
        Assert.Equal("goi dau duong sinh", TextSearch.Normalize("Gội Đầu Dưỡng Sinh"));
        var items = new[]
        {
            (Title: "Massage chân 60 phút - Nữ", Text: "Thư giãn đôi chân"),
            (Title: "Gội đầu dưỡng sinh cơ bản", Text: "Gội thảo dược"),
        };
        var results = TextSearch.Search(items, "goi dau", x => (x.Title, x.Text, null));
        Assert.Single(results);
        Assert.Equal("Gội đầu dưỡng sinh cơ bản", results[0].Title);
    }

    [Fact]
    public void DatabaseConfig_ParsesRenderAndNeonPostgresUris_AndKeepsSqlServerFallback()
    {
        var emptyCfg = new ConfigurationBuilder().Build();

        // Render internal postgres:// URI (no explicit port)
        var (p1, cs1) = DatabaseConfig.Resolve(emptyCfg, "postgres://osakaspa:s3cr%40t@dpg-abc.singapore-postgres.render.com/osakaspa");
        Assert.Equal("PostgreSQL", p1);
        Assert.Contains("Host=dpg-abc.singapore-postgres.render.com", cs1);
        Assert.Contains("Port=5432", cs1);
        Assert.Contains("Database=osakaspa", cs1);
        Assert.Contains("Username=osakaspa", cs1);
        Assert.Contains("Password=s3cr@t", cs1);

        // Neon/Supabase postgresql:// URI with sslmode=require
        var (p2, cs2) = DatabaseConfig.Resolve(emptyCfg, "postgresql://neondb_owner:pass123@ep-cool.ap-southeast-1.aws.neon.tech:5432/neondb?sslmode=require");
        Assert.Equal("PostgreSQL", p2);
        Assert.Contains("SSL Mode=Require", cs2);

        // Local SQL Server fallback
        var (p3, cs3) = DatabaseConfig.Resolve(emptyCfg, "");
        Assert.Equal("SqlServer", p3);
        Assert.Contains("SQLEXPRESS", cs3);
    }
}
