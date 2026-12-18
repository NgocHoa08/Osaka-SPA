using System.Text.Json;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

public static class CatalogMapper
{
    private static JsonElement Parse(string json)
    {
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.Clone();
    }

    private static string[] ParseStringArray(string json) =>
        JsonSerializer.Deserialize<string[]>(json) ?? [];

    public static BranchDto ToDto(this BranchEntity e) =>
        new(e.Id, e.Name, e.ShortName, e.Address, e.Phone, e.Hours, e.Capacity, e.Image, e.MapUrl, e.MapEmbed, e.NotificationEmail);

    public static TreatmentDto ToDto(this TreatmentEntity e) =>
        new(e.Id, e.CategoryId, e.Name, e.Duration, e.Price, e.Gender, e.Description, e.Image, e.ImagePos, e.Popular);

    public static ServiceLandingDto ToDto(this ServiceCategoryEntity e) =>
        new(
            e.Slug,
            e.Name,
            e.TabLabel,
            e.ShortDesc,
            e.CardImage,
            e.CardImagePos,
            e.AltCardJson is null ? null : Parse(e.AltCardJson),
            e.Featured,
            Parse(e.HeroJson),
            Parse(e.IntroJson),
            Parse(e.ProblemsJson),
            Parse(e.ProcessJson),
            Parse(e.BenefitsJson),
            Parse(e.SpacesJson),
            Parse(e.FaqsJson));

    public static PromotionDto ToDto(this PromotionEntity e) =>
        new(e.Id, e.Title, e.Excerpt, e.Image, e.DiscountPercent, e.ValidUntil, ParseStringArray(e.AppliesToJson), ParseStringArray(e.DetailsJson));

    public static TestimonialDto ToDto(this TestimonialEntity e) =>
        new(e.Id, e.Name, e.Location, e.Rating, e.Text, e.Avatar, e.Photo, e.PhotoPos);

    public static ArticleDto ToDto(this ArticleEntity e) =>
        new(
            e.Slug,
            e.Title,
            e.Excerpt,
            e.Image,
            e.ImagePos,
            e.Category,
            e.Date,
            e.Author,
            Parse(e.BodyJson),
            e.ContentHtml,
            e.IsActive,
            e.ShowOnHome,
            e.MetaTitle,
            e.MetaDescription);

    public static FaqDto ToDto(this FaqEntity e) => new(e.Question, e.Answer, e.Id);

    public static BookingDto ToDto(this BookingEntity e) =>
        new(
            e.Id, e.Name, e.Phone, e.Email, e.People, e.BranchId, e.ServiceId,
            e.Date, e.Time, e.Duration, e.Note, e.Total, e.Status, e.CreatedAt.ToString("O"));

    public static ConsultationDto ToDto(this ConsultationEntity e) =>
        new(e.Id, e.Name, e.Phone, e.Topic, e.BranchId, e.Message, e.CreatedAt.ToString("O"), e.Handled);

    public static AdminUserDto ToDto(this AdminUserEntity e, IReadOnlyDictionary<string, string>? branchNames = null)
    {
        string? bName = e.Branch?.Name;
        if (bName is null && e.BranchId is not null && branchNames is not null)
            branchNames.TryGetValue(e.BranchId, out bName);
        return new AdminUserDto(e.Id, e.Username, e.DisplayName, e.Role, e.BranchId, bName, e.IsActive, e.CreatedAt.ToString("O"));
    }

    public static EmailLogDto ToDto(this EmailLogEntity e) =>
        new(e.Id, e.BookingId, e.BranchId, e.Kind, e.ToEmail, e.Subject, e.Status, e.ErrorMessage, e.CreatedAt.ToString("O"));
}
