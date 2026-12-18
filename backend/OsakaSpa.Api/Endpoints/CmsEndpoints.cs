using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Api.Endpoints;

public static partial class CmsEndpoints
{
    private static readonly JsonSerializerOptions JsonOpts = new(JsonSerializerDefaults.Web);

    [GeneratedRegex(@"[^a-z0-9]+")]
    private static partial Regex NonSlugRegex();

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}$")]
    private static partial Regex IsoDateRegex();

    private const string DefaultTreatmentImage = "/assets/figma/3ec53f93585a4540.png";
    private const string DefaultPromoImage = "/assets/figma/af2b91ab3b048c1a.png";
    private const string DefaultAvatarImage = "/assets/figma/517d678e410aa95f.png";

    public static void MapCmsEndpoints(this WebApplication app)
    {
        var cms = app.MapGroup("/api/admin").RequireAuthorization("SuperAdminOnly");

        // ================= Site Config (Brand, Hotline, Socials, Home Philosophy & Stats) =================
        cms.MapGet("/site-config", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var row = await db.SiteSettings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == 1, ct);
            if (row is null || string.IsNullOrWhiteSpace(row.ConfigJson))
                return Results.Ok(new { });
            using var doc = JsonDocument.Parse(row.ConfigJson);
            return Results.Ok(doc.RootElement.Clone());
        });

        cms.MapPut("/site-config", async (JsonElement payload, OsakaDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            if (payload.ValueKind != JsonValueKind.Object)
                return Results.BadRequest(new { message = "Dữ liệu cấu hình website không hợp lệ." });

            var json = payload.GetRawText();
            if (json.Length > 200_000)
                return Results.BadRequest(new { message = "Nội dung cấu hình quá lớn." });

            var row = await db.SiteSettings.FirstOrDefaultAsync(x => x.Id == 1, ct);
            if (row is null)
            {
                row = new SiteSettingEntity { Id = 1, ConfigJson = json, UpdatedAt = clock.GetUtcNow() };
                db.SiteSettings.Add(row);
            }
            else
            {
                row.ConfigJson = json;
                row.UpdatedAt = clock.GetUtcNow();
            }
            await db.SaveChangesAsync(ct);

            using var doc = JsonDocument.Parse(row.ConfigJson);
            return Results.Ok(doc.RootElement.Clone());
        });

        // ================= Service Categories =================
        cms.MapPut("/services/{slug}", async (string slug, UpdateServiceCategoryRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var item = await db.ServiceCategories.FirstOrDefaultAsync(s => s.Slug == slug, ct);
            if (item is null) return Results.NotFound(new { message = "Không tìm thấy danh mục dịch vụ." });

            if (string.IsNullOrWhiteSpace(req.Name) || req.Name.Trim().Length < 2)
                return Results.BadRequest(new { message = "Tên danh mục dịch vụ không được để trống." });

            item.Name = req.Name.Trim();
            item.TabLabel = string.IsNullOrWhiteSpace(req.TabLabel) ? item.Name : req.TabLabel.Trim();
            item.ShortDesc = (req.ShortDesc ?? "").Trim();
            if (!string.IsNullOrWhiteSpace(req.CardImage)) item.CardImage = req.CardImage.Trim();
            item.CardImagePos = string.IsNullOrWhiteSpace(req.CardImagePos) ? null : req.CardImagePos.Trim();
            item.Featured = req.Featured;

            if (!string.IsNullOrWhiteSpace(req.HeroImage))
            {
                var heroImg = req.HeroImage.Trim();
                if (heroImg.Length > 300)
                    return Results.BadRequest(new { message = "Đường dẫn ảnh banner dịch vụ tối đa 300 ký tự." });
                try
                {
                    var heroNode = System.Text.Json.Nodes.JsonNode.Parse(item.HeroJson)?.AsObject();
                    if (heroNode is not null)
                    {
                        heroNode["image"] = heroImg;
                        item.HeroJson = heroNode.ToJsonString();
                    }
                }
                catch { /* preserve existing HeroJson if malformed */ }
            }

            await db.SaveChangesAsync(ct);
            return Results.Ok(item.ToDto());
        });

        // ================= Treatments (Bảng giá & Liệu trình) =================
        cms.MapPost("/treatments", async (SaveTreatmentRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var err = await ValidateTreatmentAsync(req, db, ct);
            if (err is not null) return Results.BadRequest(new { message = err });

            var baseId = Slugify(string.IsNullOrWhiteSpace(req.Id) ? req.Name : req.Id);
            if (baseId.Length < 2) baseId = $"lt-{Random.Shared.Next(1000, 9999)}";
            var id = baseId;
            var suffix = 2;
            while (await db.Treatments.AsNoTracking().AnyAsync(t => t.Id == id, ct))
                id = $"{baseId}-{suffix++}";

            var maxSort = await db.Treatments.AsNoTracking().Select(t => (int?)t.SortOrder).MaxAsync(ct) ?? 0;
            var entity = new TreatmentEntity
            {
                Id = id,
                CategoryId = req.CategoryId.Trim(),
                Name = req.Name.Trim(),
                Duration = req.Duration,
                Price = req.Price,
                Gender = NormalizeGender(req.Gender),
                Description = (req.Description ?? "").Trim(),
                Image = string.IsNullOrWhiteSpace(req.Image) ? DefaultTreatmentImage : req.Image.Trim(),
                ImagePos = string.IsNullOrWhiteSpace(req.ImagePos) ? null : req.ImagePos.Trim(),
                Popular = req.Popular,
                SortOrder = maxSort + 1,
            };

            db.Treatments.Add(entity);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/treatments/{entity.Id}", entity.ToDto());
        });

        cms.MapPut("/treatments/{id}", async (string id, SaveTreatmentRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Treatments.FirstOrDefaultAsync(t => t.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy liệu trình." });

            var err = await ValidateTreatmentAsync(req, db, ct);
            if (err is not null) return Results.BadRequest(new { message = err });

            entity.CategoryId = req.CategoryId.Trim();
            entity.Name = req.Name.Trim();
            entity.Duration = req.Duration;
            entity.Price = req.Price;
            entity.Gender = NormalizeGender(req.Gender);
            entity.Description = (req.Description ?? "").Trim();
            if (!string.IsNullOrWhiteSpace(req.Image)) entity.Image = req.Image.Trim();
            entity.ImagePos = string.IsNullOrWhiteSpace(req.ImagePos) ? null : req.ImagePos.Trim();
            entity.Popular = req.Popular;

            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        cms.MapDelete("/treatments/{id}", async (string id, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Treatments.FirstOrDefaultAsync(t => t.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy liệu trình." });

            if (await db.Bookings.AsNoTracking().AnyAsync(b => b.ServiceId == id, ct))
                return Results.BadRequest(new { message = "Không thể xóa liệu trình đã có đơn đặt lịch. Hãy sửa tên hoặc giá thay vì xóa." });

            db.Treatments.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, $"Đã xóa liệu trình '{entity.Name}'."));
        });

        // ================= Promotions (Chương trình ưu đãi) =================
        cms.MapPost("/promotions", async (SavePromotionRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var err = ValidatePromotion(req);
            if (err is not null) return Results.BadRequest(new { message = err });

            var baseId = Slugify(string.IsNullOrWhiteSpace(req.Id) ? req.Title : req.Id);
            if (baseId.Length < 2) baseId = $"promo-{Random.Shared.Next(1000, 9999)}";
            var id = baseId;
            var suffix = 2;
            while (await db.Promotions.AsNoTracking().AnyAsync(p => p.Id == id, ct))
                id = $"{baseId}-{suffix++}";

            var minSort = await db.Promotions.AsNoTracking().Select(p => (int?)p.SortOrder).MinAsync(ct) ?? 1;
            var entity = new PromotionEntity
            {
                Id = id,
                Title = req.Title.Trim(),
                Excerpt = req.Excerpt.Trim(),
                Image = string.IsNullOrWhiteSpace(req.Image) ? DefaultPromoImage : req.Image.Trim(),
                DiscountPercent = req.DiscountPercent,
                ValidUntil = req.ValidUntil.Trim(),
                AppliesToJson = JsonSerializer.Serialize(CleanStrings(req.AppliesTo), JsonOpts),
                DetailsJson = JsonSerializer.Serialize(CleanStrings(req.Details), JsonOpts),
                SortOrder = minSort - 1,
            };

            db.Promotions.Add(entity);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/promotions/{entity.Id}", entity.ToDto());
        });

        cms.MapPut("/promotions/{id}", async (string id, SavePromotionRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Promotions.FirstOrDefaultAsync(p => p.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy chương trình ưu đãi." });

            var err = ValidatePromotion(req);
            if (err is not null) return Results.BadRequest(new { message = err });

            entity.Title = req.Title.Trim();
            entity.Excerpt = req.Excerpt.Trim();
            if (!string.IsNullOrWhiteSpace(req.Image)) entity.Image = req.Image.Trim();
            entity.DiscountPercent = req.DiscountPercent;
            entity.ValidUntil = req.ValidUntil.Trim();
            entity.AppliesToJson = JsonSerializer.Serialize(CleanStrings(req.AppliesTo), JsonOpts);
            entity.DetailsJson = JsonSerializer.Serialize(CleanStrings(req.Details), JsonOpts);

            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        cms.MapDelete("/promotions/{id}", async (string id, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Promotions.FirstOrDefaultAsync(p => p.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy chương trình ưu đãi." });

            db.Promotions.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, $"Đã xóa ưu đãi '{entity.Title}'."));
        });

        // ================= Testimonials (Đánh giá khách hàng) =================
        cms.MapPost("/testimonials", async (SaveTestimonialRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var err = ValidateTestimonial(req);
            if (err is not null) return Results.BadRequest(new { message = err });

            var id = $"t-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds():X}-{Random.Shared.Next(100, 999)}";
            var minSort = await db.Testimonials.AsNoTracking().Select(t => (int?)t.SortOrder).MinAsync(ct) ?? 1;
            var entity = new TestimonialEntity
            {
                Id = id,
                Name = req.Name.Trim(),
                Location = req.Location.Trim(),
                Rating = req.Rating,
                Text = req.Text.Trim(),
                Avatar = string.IsNullOrWhiteSpace(req.Avatar) ? DefaultAvatarImage : req.Avatar.Trim(),
                Photo = string.IsNullOrWhiteSpace(req.Photo) ? null : req.Photo.Trim(),
                PhotoPos = string.IsNullOrWhiteSpace(req.PhotoPos) ? null : req.PhotoPos.Trim(),
                SortOrder = minSort - 1,
            };

            db.Testimonials.Add(entity);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/testimonials/{entity.Id}", entity.ToDto());
        });

        cms.MapPut("/testimonials/{id}", async (string id, SaveTestimonialRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Testimonials.FirstOrDefaultAsync(t => t.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy đánh giá khách hàng." });

            var err = ValidateTestimonial(req);
            if (err is not null) return Results.BadRequest(new { message = err });

            entity.Name = req.Name.Trim();
            entity.Location = req.Location.Trim();
            entity.Rating = req.Rating;
            entity.Text = req.Text.Trim();
            if (!string.IsNullOrWhiteSpace(req.Avatar)) entity.Avatar = req.Avatar.Trim();
            entity.Photo = string.IsNullOrWhiteSpace(req.Photo) ? null : req.Photo.Trim();
            entity.PhotoPos = string.IsNullOrWhiteSpace(req.PhotoPos) ? null : req.PhotoPos.Trim();

            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        cms.MapDelete("/testimonials/{id}", async (string id, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Testimonials.FirstOrDefaultAsync(t => t.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy đánh giá khách hàng." });

            db.Testimonials.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, $"Đã xóa đánh giá của '{entity.Name}'."));
        });

        // ================= Home FAQs (Câu hỏi thường gặp) =================
        cms.MapPost("/faqs", async (SaveFaqRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(req.Q) || string.IsNullOrWhiteSpace(req.A))
                return Results.BadRequest(new { message = "Vui lòng nhập đầy đủ câu hỏi và câu trả lời." });

            var maxSort = await db.Faqs.AsNoTracking().Select(f => (int?)f.SortOrder).MaxAsync(ct) ?? 0;
            var entity = new FaqEntity
            {
                Question = req.Q.Trim(),
                Answer = req.A.Trim(),
                SortOrder = maxSort + 1,
            };

            db.Faqs.Add(entity);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/faqs/{entity.Id}", entity.ToDto());
        });

        cms.MapPut("/faqs/{id:int}", async (int id, SaveFaqRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Faqs.FirstOrDefaultAsync(f => f.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy câu hỏi." });

            if (string.IsNullOrWhiteSpace(req.Q) || string.IsNullOrWhiteSpace(req.A))
                return Results.BadRequest(new { message = "Vui lòng nhập đầy đủ câu hỏi và câu trả lời." });

            entity.Question = req.Q.Trim();
            entity.Answer = req.A.Trim();
            await db.SaveChangesAsync(ct);
            return Results.Ok(entity.ToDto());
        });

        cms.MapDelete("/faqs/{id:int}", async (int id, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.Faqs.FirstOrDefaultAsync(f => f.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy câu hỏi." });

            db.Faqs.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new ActionResultDto(true, "Đã xóa câu hỏi thường gặp."));
        });
    }

    private static async Task<string?> ValidateTreatmentAsync(SaveTreatmentRequest req, OsakaDbContext db, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(req.Name) || req.Name.Trim().Length < 2)
            return "Vui lòng nhập tên liệu trình.";
        if (string.IsNullOrWhiteSpace(req.CategoryId) || !await db.ServiceCategories.AsNoTracking().AnyAsync(s => s.Slug == req.CategoryId.Trim(), ct))
            return "Danh mục dịch vụ không hợp lệ.";
        if (req.Duration < 10 || req.Duration > 360)
            return "Thời lượng phải từ 10 đến 360 phút.";
        if (req.Price < 0 || req.Price > 50_000_000)
            return "Giá dịch vụ không hợp lệ.";
        return null;
    }

    private static string? ValidatePromotion(SavePromotionRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Title) || req.Title.Trim().Length < 3)
            return "Vui lòng nhập tiêu đề ưu đãi.";
        if (string.IsNullOrWhiteSpace(req.Excerpt))
            return "Vui lòng nhập mô tả ngắn cho ưu đãi.";
        if (req.DiscountPercent < 0 || req.DiscountPercent > 100)
            return "Phần trăm giảm giá phải từ 0 đến 100.";
        if (string.IsNullOrWhiteSpace(req.ValidUntil) || !IsoDateRegex().IsMatch(req.ValidUntil.Trim()))
            return "Hạn áp dụng phải theo định dạng yyyy-MM-dd.";
        return null;
    }

    private static string? ValidateTestimonial(SaveTestimonialRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Name) || req.Name.Trim().Length < 2)
            return "Vui lòng nhập tên khách hàng.";
        if (string.IsNullOrWhiteSpace(req.Location))
            return "Vui lòng nhập khu vực khách hàng.";
        if (req.Rating < 1 || req.Rating > 5)
            return "Số sao phải từ 1 đến 5.";
        if (string.IsNullOrWhiteSpace(req.Text) || req.Text.Trim().Length < 5)
            return "Vui lòng nhập nội dung đánh giá.";
        return null;
    }

    private static string? NormalizeGender(string? raw)
    {
        var v = (raw ?? "").Trim().ToLowerInvariant();
        return v is "nam" or "nu" ? v : null;
    }

    private static string[] CleanStrings(string[]? items) =>
        (items ?? []).Select(x => (x ?? "").Trim()).Where(x => x.Length > 0).ToArray();

    private static string Slugify(string raw)
    {
        var norm = TextSearch.Normalize(raw);
        var slug = NonSlugRegex().Replace(norm, "-").Trim('-');
        return slug.Length > 72 ? slug[..72].TrimEnd('-') : slug;
    }
}
