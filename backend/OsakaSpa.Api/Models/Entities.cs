namespace OsakaSpa.Api.Models;

public class BranchEntity
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string ShortName { get; set; } = "";
    public string Address { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Hours { get; set; } = "";
    public int Capacity { get; set; }
    public string? NotificationEmail { get; set; }
    public string Image { get; set; } = "";
    public string MapUrl { get; set; } = "";
    public string MapEmbed { get; set; } = "";
    public int SortOrder { get; set; }

    public ICollection<BookingEntity> Bookings { get; set; } = [];
}

public class ServiceCategoryEntity
{
    public string Slug { get; set; } = "";
    public string Name { get; set; } = "";
    public string TabLabel { get; set; } = "";
    public string ShortDesc { get; set; } = "";
    public string CardImage { get; set; } = "";
    public string? CardImagePos { get; set; }
    public string? AltCardJson { get; set; }
    public bool Featured { get; set; }
    public int SortOrder { get; set; }

    // Structured landing-page sections serialized as UTF-8 JSON
    public string HeroJson { get; set; } = "{}";
    public string IntroJson { get; set; } = "{}";
    public string ProblemsJson { get; set; } = "[]";
    public string ProcessJson { get; set; } = "[]";
    public string BenefitsJson { get; set; } = "[]";
    public string SpacesJson { get; set; } = "[]";
    public string FaqsJson { get; set; } = "[]";

    public ICollection<TreatmentEntity> Treatments { get; set; } = [];
}

public class TreatmentEntity
{
    public string Id { get; set; } = "";
    public string CategoryId { get; set; } = "";
    public string Name { get; set; } = "";
    public int Duration { get; set; }
    public int Price { get; set; }
    public string? Gender { get; set; } // "nam" | "nu" | null
    public string Description { get; set; } = "";
    public string Image { get; set; } = "";
    public string? ImagePos { get; set; }
    public bool Popular { get; set; }
    public int SortOrder { get; set; }

    public ServiceCategoryEntity? Category { get; set; }
    public ICollection<BookingEntity> Bookings { get; set; } = [];
}

public class BookingEntity
{
    public string Id { get; set; } = ""; // OSK-YYMMDD-XXXX
    public string Name { get; set; } = "";
    public string Phone { get; set; } = ""; // normalized 0xxxxxxxxx
    public string? Email { get; set; }
    public int People { get; set; }
    public string BranchId { get; set; } = "";
    public string ServiceId { get; set; } = ""; // FK -> Treatments.Id
    public string Date { get; set; } = ""; // yyyy-MM-dd
    public string Time { get; set; } = ""; // HH:mm
    public int Duration { get; set; }
    public string? Note { get; set; }
    public int Total { get; set; }
    public string Status { get; set; } = "pending"; // pending | confirmed | completed | cancelled
    public DateTimeOffset CreatedAt { get; set; }

    public BranchEntity? Branch { get; set; }
    public TreatmentEntity? Treatment { get; set; }
}

public class ConsultationEntity
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Topic { get; set; } = "";
    public string? BranchId { get; set; }
    public string? Message { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public bool Handled { get; set; }

    public BranchEntity? Branch { get; set; }
}

public class PromotionEntity
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Excerpt { get; set; } = "";
    public string Image { get; set; } = "";
    public int DiscountPercent { get; set; }
    public string ValidUntil { get; set; } = ""; // yyyy-MM-dd
    public string AppliesToJson { get; set; } = "[]";
    public string DetailsJson { get; set; } = "[]";
    public int SortOrder { get; set; }
}

public class TestimonialEntity
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string Location { get; set; } = "";
    public int Rating { get; set; }
    public string Text { get; set; } = "";
    public string Avatar { get; set; } = "";
    public string? Photo { get; set; }
    public string? PhotoPos { get; set; }
    public int SortOrder { get; set; }
}

public class ArticleEntity
{
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public string Excerpt { get; set; } = "";
    public string Image { get; set; } = "";
    public string? ImagePos { get; set; }
    public string Category { get; set; } = "";
    public string Date { get; set; } = ""; // yyyy-MM-dd
    public string Author { get; set; } = "";
    public string BodyJson { get; set; } = "[]";
    public string? ContentHtml { get; set; }
    public bool IsActive { get; set; } = true;
    public bool ShowOnHome { get; set; } = true;
    public string? MetaTitle { get; set; }
    public string? MetaDescription { get; set; }
    public int SortOrder { get; set; }
}

public class FaqEntity
{
    public int Id { get; set; }
    public string Question { get; set; } = "";
    public string Answer { get; set; } = "";
    public int SortOrder { get; set; }
}

public class AdminUserEntity
{
    public int Id { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string Role { get; set; } = "BranchAdmin"; // SuperAdmin | BranchAdmin
    public string? BranchId { get; set; } // null for SuperAdmin; Branch.Id for BranchAdmin
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }

    public BranchEntity? Branch { get; set; }
}

public class EmailSettingEntity
{
    public int Id { get; set; } = 1;
    public bool Enabled { get; set; }
    public string SmtpHost { get; set; } = "smtp.gmail.com";
    public int SmtpPort { get; set; } = 587;
    public bool UseSsl { get; set; } = true;
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public string FromEmail { get; set; } = "";
    public string FromName { get; set; } = "Osaka Spa";
    public string AdminNotificationEmail { get; set; } = "";
    public string SiteUrl { get; set; } = "http://localhost:5173";
    public bool SendCustomerOnCreate { get; set; } = true;
    public bool SendCustomerOnConfirm { get; set; } = true;
    public bool SendCustomerOnCancel { get; set; } = true;
    public bool SendAdminOnNewOrder { get; set; } = true;
    public DateTimeOffset UpdatedAt { get; set; }
}

public class EmailLogEntity
{
    public int Id { get; set; }
    public string? BookingId { get; set; }
    public string? BranchId { get; set; }
    public string Kind { get; set; } = ""; // admin_new_order | customer_received | customer_confirmed | customer_cancelled | test
    public string ToEmail { get; set; } = "";
    public string Subject { get; set; } = "";
    public string Status { get; set; } = ""; // sent | failed | skipped
    public string? ErrorMessage { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public class SiteSettingEntity
{
    public int Id { get; set; } = 1;
    public string ConfigJson { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; }
}

public class MediaAssetEntity
{
    public string Id { get; set; } = "";
    public string FileName { get; set; } = "";
    public string Title { get; set; } = "";
    public string Folder { get; set; } = "uploads";
    public string ContentType { get; set; } = "image/jpeg";
    public long SizeBytes { get; set; }
    public int Width { get; set; }
    public int Height { get; set; }
    public byte[] Data { get; set; } = [];
    public string UploadedBy { get; set; } = "admin";
    public DateTimeOffset CreatedAt { get; set; }
}
