using System.Text.Json;

namespace OsakaSpa.Api.Models;

public record BranchDto(
    string Id,
    string Name,
    string ShortName,
    string Address,
    string Phone,
    string Hours,
    int Capacity,
    string Image,
    string MapUrl,
    string MapEmbed,
    string? NotificationEmail = null
);

public record TreatmentDto(
    string Id,
    string CategoryId,
    string Name,
    int Duration,
    int Price,
    string? Gender,
    string Description,
    string Image,
    string? ImagePos,
    bool Popular
);

public record ServiceLandingDto(
    string Slug,
    string Name,
    string TabLabel,
    string ShortDesc,
    string CardImage,
    string? CardImagePos,
    JsonElement? AltCard,
    bool Featured,
    JsonElement Hero,
    JsonElement Intro,
    JsonElement Problems,
    JsonElement Process,
    JsonElement Benefits,
    JsonElement Spaces,
    JsonElement Faqs
);

public record PromotionDto(
    string Id,
    string Title,
    string Excerpt,
    string Image,
    int DiscountPercent,
    string ValidUntil,
    string[] AppliesTo,
    string[] Details
);

public record TestimonialDto(
    string Id,
    string Name,
    string Location,
    int Rating,
    string Text,
    string Avatar,
    string? Photo,
    string? PhotoPos
);

public record ArticleDto(
    string Slug,
    string Title,
    string Excerpt,
    string Image,
    string? ImagePos,
    string Category,
    string Date,
    string Author,
    JsonElement Body,
    string? ContentHtml = null,
    bool IsActive = true,
    bool ShowOnHome = true,
    string? MetaTitle = null,
    string? MetaDescription = null
);

public record SaveArticleRequest(
    string? Slug,
    string Title,
    string? Excerpt,
    string? Image,
    string? ImagePos,
    string Category,
    string? Date,
    string? Author,
    JsonElement Body,
    string? ContentHtml = null,
    bool? IsActive = null,
    bool? ShowOnHome = null,
    string? MetaTitle = null,
    string? MetaDescription = null
);

public record PatchArticleFlagsRequest(
    bool? IsActive = null,
    bool? ShowOnHome = null
);

public record FaqDto(string Q, string A, int Id = 0);

public record CatalogDto(
    List<BranchDto> Branches,
    List<ServiceLandingDto> Services,
    List<TreatmentDto> Treatments,
    List<PromotionDto> Promotions,
    List<TestimonialDto> Testimonials,
    List<ArticleDto> Articles,
    List<FaqDto> HomeFaqs,
    JsonElement? SiteConfig = null
);

public record SaveTreatmentRequest(
    string? Id,
    string CategoryId,
    string Name,
    int Duration,
    int Price,
    string? Gender,
    string Description,
    string? Image,
    string? ImagePos,
    bool Popular
);

public record UpdateServiceCategoryRequest(
    string Name,
    string TabLabel,
    string ShortDesc,
    string? CardImage,
    string? CardImagePos,
    bool Featured,
    string? HeroImage = null
);

public record SavePromotionRequest(
    string? Id,
    string Title,
    string Excerpt,
    string? Image,
    int DiscountPercent,
    string ValidUntil,
    string[]? AppliesTo,
    string[]? Details
);

public record SaveTestimonialRequest(
    string? Id,
    string Name,
    string Location,
    int Rating,
    string Text,
    string? Avatar,
    string? Photo,
    string? PhotoPos
);

public record SaveFaqRequest(string Q, string A);

public record SlotDto(string Time, bool Available, int Remaining, string? Reason);

public record SlotsResponseDto(List<SlotDto> Slots, string? NextAvailableDate);

public record BookingDto(
    string Id,
    string Name,
    string Phone,
    string? Email,
    int People,
    string BranchId,
    string ServiceId,
    string Date,
    string Time,
    int Duration,
    string? Note,
    int Total,
    string Status,
    string CreatedAt
);

public record CreateBookingRequest(
    string Name,
    string Phone,
    string? Email,
    int People,
    string BranchId,
    string ServiceId,
    string Date,
    string? Time,
    string? Note
);

public record CreateBookingResponse(BookingDto? Booking, Dictionary<string, string> Errors);

public record ActionResultDto(bool Ok, string Message);

public record UpdateStatusRequest(string Status);

public record ConsultationDto(
    string Id,
    string Name,
    string Phone,
    string Topic,
    string? BranchId,
    string? Message,
    string CreatedAt,
    bool Handled
);

public record CreateConsultationRequest(string Name, string Phone, string Topic, string? Message, string? BranchId = null);

public record CreateConsultationResponse(ConsultationDto? Item, Dictionary<string, string> Errors);

public record UpdateHandledRequest(bool Handled);

public record LoginRequest(string Username, string Password);

public record LoginResponse(
    string Token,
    string Username,
    string DisplayName,
    string Role,
    string? BranchId,
    string? BranchName,
    string ExpiresAt
);

public record AdminUserDto(
    int Id,
    string Username,
    string DisplayName,
    string Role,
    string? BranchId,
    string? BranchName,
    bool IsActive,
    string CreatedAt
);

public record CreateAdminAccountRequest(
    string Username,
    string Password,
    string DisplayName,
    string Role,
    string? BranchId
);

public record UpdateAdminAccountRequest(
    string? DisplayName,
    string? Role,
    string? BranchId,
    bool? IsActive,
    string? NewPassword
);

public record UpdateBranchConfigRequest(
    string Name,
    string ShortName,
    string Address,
    string Phone,
    string Hours,
    int Capacity,
    string? NotificationEmail = null,
    string? Image = null
);

public record BranchEmailDto(string BranchId, string BranchName, string? NotificationEmail);

public record EmailSettingsDto(
    bool Enabled,
    string SmtpHost,
    int SmtpPort,
    bool UseSsl,
    string Username,
    bool HasPassword,
    string FromEmail,
    string FromName,
    string AdminNotificationEmail,
    string SiteUrl,
    bool SendCustomerOnCreate,
    bool SendCustomerOnConfirm,
    bool SendCustomerOnCancel,
    bool SendAdminOnNewOrder,
    string UpdatedAt,
    List<BranchEmailDto> BranchEmails,
    bool RelayConfigured = false,
    string? RelayTargetUrl = null
);

public record UpdateEmailSettingsRequest(
    bool Enabled,
    string SmtpHost,
    int SmtpPort,
    bool UseSsl,
    string Username,
    string? Password,
    bool ClearPassword,
    string FromEmail,
    string FromName,
    string AdminNotificationEmail,
    string SiteUrl,
    bool SendCustomerOnCreate,
    bool SendCustomerOnConfirm,
    bool SendCustomerOnCancel,
    bool SendAdminOnNewOrder,
    Dictionary<string, string?>? BranchEmails
);

public record TestEmailRequest(string ToEmail);

public record EmailLogDto(
    int Id,
    string? BookingId,
    string? BranchId,
    string Kind,
    string ToEmail,
    string Subject,
    string Status,
    string? ErrorMessage,
    string CreatedAt
);

public record EmailActionResultDto(bool Ok, string Message, EmailLogDto? Log = null);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public record AdminSummaryDto(
    int Total,
    int Today,
    int Pending,
    int Confirmed,
    int Revenue,
    int UnhandledConsultations
);

public record OrderStreamEvent(
    string Type,       // booking.created | booking.updated | booking.cancelled | consultation.created
    string? BranchId,
    BookingDto? Booking,
    ConsultationDto? Consultation,
    string Timestamp
);

public record SearchResponseDto(
    List<ServiceLandingDto> Services,
    List<TreatmentDto> Treatments,
    List<ArticleDto> Articles
);

public record MediaAssetDto(
    string Id,
    string Url,
    string FileName,
    string Title,
    string Folder,
    string ContentType,
    long SizeBytes,
    int Width,
    int Height,
    string UploadedBy,
    string CreatedAt
);

public record UpdateMediaAssetRequest(string Title, string Folder);
