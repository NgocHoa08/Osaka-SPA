using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Data;

public record AdminSeedConfig(string Username, string Password, string DisplayName, string Role, string? BranchId);

public static class DbSeeder
{
    public static async Task SeedAsync(OsakaDbContext db, IConfiguration config, ILogger logger, CancellationToken ct = default)
    {
        if (db.Database.IsSqlServer())
        {
            await db.Database.MigrateAsync(ct);
        }
        else
        {
            await db.Database.EnsureCreatedAsync(ct);
            if (db.Database.IsNpgsql())
            {
                // Ensure newly added tables exist on already-provisioned PostgreSQL databases (e.g. Render)
                await db.Database.ExecuteSqlRawAsync(
                    """
                    CREATE TABLE IF NOT EXISTS "SiteSettings" (
                        "Id" integer NOT NULL PRIMARY KEY,
                        "ConfigJson" text NOT NULL,
                        "UpdatedAt" timestamp with time zone NOT NULL
                    );
                    CREATE TABLE IF NOT EXISTS "MediaAssets" (
                        "Id" varchar(64) NOT NULL PRIMARY KEY,
                        "FileName" varchar(200) NOT NULL,
                        "Title" varchar(200) NOT NULL,
                        "Folder" varchar(40) NOT NULL,
                        "ContentType" varchar(64) NOT NULL,
                        "SizeBytes" bigint NOT NULL,
                        "Width" integer NOT NULL,
                        "Height" integer NOT NULL,
                        "Data" bytea NOT NULL,
                        "UploadedBy" varchar(64) NOT NULL,
                        "CreatedAt" timestamp with time zone NOT NULL
                    );
                    CREATE INDEX IF NOT EXISTS "IX_MediaAssets_Folder" ON "MediaAssets" ("Folder");
                    CREATE INDEX IF NOT EXISTS "IX_MediaAssets_CreatedAt" ON "MediaAssets" ("CreatedAt");
                    ALTER TABLE "Articles" ADD COLUMN IF NOT EXISTS "ContentHtml" text;
                    ALTER TABLE "Articles" ADD COLUMN IF NOT EXISTS "IsActive" boolean NOT NULL DEFAULT true;
                    ALTER TABLE "Articles" ADD COLUMN IF NOT EXISTS "ShowOnHome" boolean NOT NULL DEFAULT true;
                    ALTER TABLE "Articles" ADD COLUMN IF NOT EXISTS "MetaTitle" varchar(250);
                    ALTER TABLE "Articles" ADD COLUMN IF NOT EXISTS "MetaDescription" varchar(500);
                    """, ct);
            }
        }

        var seedPath = Path.Combine(AppContext.BaseDirectory, "Data", "seed-catalog.json");
        if (!File.Exists(seedPath))
        {
            seedPath = Path.Combine(Directory.GetCurrentDirectory(), "Data", "seed-catalog.json");
        }

        if (File.Exists(seedPath))
        {
            using var doc = JsonDocument.Parse(await File.ReadAllTextAsync(seedPath, ct));
            var root = doc.RootElement;

            // 1. Branches (MUST be seeded before AdminUsers due to BranchId FK)
            if (!await db.Branches.AnyAsync(ct) && root.TryGetProperty("branches", out var branchesEl))
            {
                var order = 0;
                foreach (var el in branchesEl.EnumerateArray())
                {
                    db.Branches.Add(new BranchEntity
                    {
                        Id = el.GetProperty("id").GetString()!,
                        Name = el.GetProperty("name").GetString()!,
                        ShortName = el.GetProperty("shortName").GetString()!,
                        Address = el.GetProperty("address").GetString()!,
                        Phone = el.GetProperty("phone").GetString()!,
                        Hours = el.GetProperty("hours").GetString()!,
                        Capacity = el.GetProperty("capacity").GetInt32(),
                        Image = el.GetProperty("image").GetString()!,
                        MapUrl = el.GetProperty("mapUrl").GetString()!,
                        MapEmbed = el.GetProperty("mapEmbed").GetString()!,
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 2. Services
            if (!await db.ServiceCategories.AnyAsync(ct) && root.TryGetProperty("services", out var servicesEl))
            {
                var order = 0;
                foreach (var el in servicesEl.EnumerateArray())
                {
                    db.ServiceCategories.Add(new ServiceCategoryEntity
                    {
                        Slug = el.GetProperty("slug").GetString()!,
                        Name = el.GetProperty("name").GetString()!,
                        TabLabel = el.GetProperty("tabLabel").GetString()!,
                        ShortDesc = el.GetProperty("shortDesc").GetString()!,
                        CardImage = el.GetProperty("cardImage").GetString()!,
                        CardImagePos = el.TryGetProperty("cardImagePos", out var pos) ? pos.GetString() : null,
                        AltCardJson = el.TryGetProperty("altCard", out var alt) && alt.ValueKind != JsonValueKind.Null ? alt.GetRawText() : null,
                        Featured = el.GetProperty("featured").GetBoolean(),
                        HeroJson = el.GetProperty("hero").GetRawText(),
                        IntroJson = el.GetProperty("intro").GetRawText(),
                        ProblemsJson = el.GetProperty("problems").GetRawText(),
                        ProcessJson = el.GetProperty("process").GetRawText(),
                        BenefitsJson = el.GetProperty("benefits").GetRawText(),
                        SpacesJson = el.GetProperty("spaces").GetRawText(),
                        FaqsJson = el.GetProperty("faqs").GetRawText(),
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 3. Treatments
            if (!await db.Treatments.AnyAsync(ct) && root.TryGetProperty("treatments", out var treatEl))
            {
                var order = 0;
                foreach (var el in treatEl.EnumerateArray())
                {
                    db.Treatments.Add(new TreatmentEntity
                    {
                        Id = el.GetProperty("id").GetString()!,
                        CategoryId = el.GetProperty("categoryId").GetString()!,
                        Name = el.GetProperty("name").GetString()!,
                        Duration = el.GetProperty("duration").GetInt32(),
                        Price = el.GetProperty("price").GetInt32(),
                        Gender = el.TryGetProperty("gender", out var g) && g.ValueKind == JsonValueKind.String ? g.GetString() : null,
                        Description = el.GetProperty("description").GetString()!,
                        Image = el.GetProperty("image").GetString()!,
                        ImagePos = el.TryGetProperty("imagePos", out var ip) && ip.ValueKind == JsonValueKind.String ? ip.GetString() : null,
                        Popular = el.TryGetProperty("popular", out var pop) && pop.ValueKind == JsonValueKind.True,
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 4. Promotions
            if (!await db.Promotions.AnyAsync(ct) && root.TryGetProperty("promotions", out var promoEl))
            {
                var order = 0;
                foreach (var el in promoEl.EnumerateArray())
                {
                    db.Promotions.Add(new PromotionEntity
                    {
                        Id = el.GetProperty("id").GetString()!,
                        Title = el.GetProperty("title").GetString()!,
                        Excerpt = el.GetProperty("excerpt").GetString()!,
                        Image = el.GetProperty("image").GetString()!,
                        DiscountPercent = el.GetProperty("discountPercent").GetInt32(),
                        ValidUntil = el.GetProperty("validUntil").GetString()!,
                        AppliesToJson = el.GetProperty("appliesTo").GetRawText(),
                        DetailsJson = el.GetProperty("details").GetRawText(),
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 5. Testimonials
            if (!await db.Testimonials.AnyAsync(ct) && root.TryGetProperty("testimonials", out var testEl))
            {
                var order = 0;
                foreach (var el in testEl.EnumerateArray())
                {
                    db.Testimonials.Add(new TestimonialEntity
                    {
                        Id = el.GetProperty("id").GetString()!,
                        Name = el.GetProperty("name").GetString()!,
                        Location = el.GetProperty("location").GetString()!,
                        Rating = el.GetProperty("rating").GetInt32(),
                        Text = el.GetProperty("text").GetString()!,
                        Avatar = el.GetProperty("avatar").GetString()!,
                        Photo = el.TryGetProperty("photo", out var ph) && ph.ValueKind == JsonValueKind.String ? ph.GetString() : null,
                        PhotoPos = el.TryGetProperty("photoPos", out var pp) && pp.ValueKind == JsonValueKind.String ? pp.GetString() : null,
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 6. Articles
            if (!await db.Articles.AnyAsync(ct) && root.TryGetProperty("articles", out var artEl))
            {
                var order = 0;
                foreach (var el in artEl.EnumerateArray())
                {
                    db.Articles.Add(new ArticleEntity
                    {
                        Slug = el.GetProperty("slug").GetString()!,
                        Title = el.GetProperty("title").GetString()!,
                        Excerpt = el.GetProperty("excerpt").GetString()!,
                        Image = el.GetProperty("image").GetString()!,
                        ImagePos = el.TryGetProperty("imagePos", out var ip) && ip.ValueKind == JsonValueKind.String ? ip.GetString() : null,
                        Category = el.GetProperty("category").GetString()!,
                        Date = el.GetProperty("date").GetString()!,
                        Author = el.GetProperty("author").GetString()!,
                        BodyJson = el.GetProperty("body").GetRawText(),
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }

            // 7. Home FAQs
            if (!await db.Faqs.AnyAsync(ct) && root.TryGetProperty("homeFaqs", out var faqEl))
            {
                var order = 0;
                foreach (var el in faqEl.EnumerateArray())
                {
                    db.Faqs.Add(new FaqEntity
                    {
                        Question = el.GetProperty("q").GetString()!,
                        Answer = el.GetProperty("a").GetString()!,
                        SortOrder = order++,
                    });
                }
                await db.SaveChangesAsync(ct);
            }
        }
        else
        {
            logger.LogWarning("Seed catalog file not found at {Path}.", seedPath);
        }

        // 8. Seed / sync AdminAccounts from appsettings.json (SuperAdmin + per-branch accounts)
        await SeedAdminAccountsAsync(db, config, logger, ct);

        // 9. Seed default EmailSettings & per-branch NotificationEmail if not yet configured
        await SeedEmailSettingsAsync(db, config, ct);

        // 10. Seed default SiteSettings (brand info, social links, home philosophy & stats)
        await SeedSiteSettingsAsync(db, ct);
    }

    private static async Task SeedAdminAccountsAsync(OsakaDbContext db, IConfiguration config, ILogger logger, CancellationToken ct)
    {
        var configured = config.GetSection("AdminAccounts").Get<List<AdminSeedConfig>>() ?? [];
        if (configured.Count == 0)
        {
            configured =
            [
                new("admin", "OsakaSpa@2026", "Quản trị tổng Osaka Spa", "SuperAdmin", null),
                new("nghiatan", "NghiaTan@2026", "Lễ tân Cơ sở Nghĩa Tân", "BranchAdmin", "nghia-tan"),
                new("linhnam", "LinhNam@2026", "Lễ tân Cơ sở Lĩnh Nam", "BranchAdmin", "linh-nam"),
                new("phudo", "PhuDo@2026", "Lễ tân Cơ sở Phú Đô", "BranchAdmin", "phu-do"),
            ];
        }

        var validBranches = (await db.Branches.AsNoTracking().Select(b => b.Id).ToListAsync(ct)).ToHashSet();
        var existingUsers = await db.AdminUsers.ToDictionaryAsync(u => u.Username, StringComparer.OrdinalIgnoreCase, ct);
        var hasher = new PasswordHasher<AdminUserEntity>();
        var changed = false;

        foreach (var item in configured)
        {
            var username = item.Username.Trim();
            if (string.IsNullOrEmpty(username)) continue;
            var branchId = string.IsNullOrWhiteSpace(item.BranchId) ? null : item.BranchId.Trim();
            if (branchId is not null && !validBranches.Contains(branchId)) branchId = null;

            if (existingUsers.TryGetValue(username, out var existing))
            {
                // Upgrade legacy "Admin" role to SuperAdmin without touching custom passwords
                if (existing.Role == "Admin" && item.Role == "SuperAdmin")
                {
                    existing.Role = "SuperAdmin";
                    existing.BranchId = null;
                    existing.IsActive = true;
                    changed = true;
                }
                continue;
            }

            var entity = new AdminUserEntity
            {
                Username = username,
                DisplayName = item.DisplayName,
                Role = item.Role is "SuperAdmin" or "BranchAdmin" ? item.Role : "BranchAdmin",
                BranchId = item.Role == "SuperAdmin" ? null : branchId,
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow,
            };
            entity.PasswordHash = hasher.HashPassword(entity, item.Password);
            db.AdminUsers.Add(entity);
            changed = true;
            logger.LogInformation("Seeded admin account '{Username}' ({Role}, branch: {Branch}).", username, entity.Role, entity.BranchId ?? "ALL");
        }

        if (changed) await db.SaveChangesAsync(ct);
    }

    private static async Task SeedEmailSettingsAsync(OsakaDbContext db, IConfiguration config, CancellationToken ct)
    {
        var sec = config.GetSection("Email");
        if (!await db.EmailSettings.AnyAsync(x => x.Id == 1, ct))
        {
            db.EmailSettings.Add(new EmailSettingEntity
            {
                Id = 1,
                Enabled = sec.GetValue("Enabled", false),
                SmtpHost = sec["SmtpHost"] ?? "smtp.gmail.com",
                SmtpPort = sec.GetValue("SmtpPort", 587),
                UseSsl = sec.GetValue("UseSsl", true),
                Username = sec["Username"] ?? "",
                Password = sec["Password"] ?? "",
                FromEmail = sec["FromEmail"] ?? "osakaspavn@gmail.com",
                FromName = sec["FromName"] ?? "Osaka Spa",
                AdminNotificationEmail = sec["AdminNotificationEmail"] ?? "osakaspavn@gmail.com",
                SiteUrl = sec["SiteUrl"] ?? "http://localhost:5173",
                SendCustomerOnCreate = sec.GetValue("SendCustomerOnCreate", true),
                SendCustomerOnConfirm = sec.GetValue("SendCustomerOnConfirm", true),
                SendCustomerOnCancel = sec.GetValue("SendCustomerOnCancel", true),
                SendAdminOnNewOrder = sec.GetValue("SendAdminOnNewOrder", true),
                UpdatedAt = DateTimeOffset.UtcNow,
            });
            await db.SaveChangesAsync(ct);
        }

        var branchEmails = sec.GetSection("BranchNotificationEmails").Get<Dictionary<string, string>>() ?? [];
        if (branchEmails.Count > 0)
        {
            var branches = await db.Branches.ToListAsync(ct);
            var dirty = false;
            foreach (var b in branches)
            {
                if (string.IsNullOrWhiteSpace(b.NotificationEmail) &&
                    branchEmails.TryGetValue(b.Id, out var email) &&
                    !string.IsNullOrWhiteSpace(email))
                {
                    b.NotificationEmail = email.Trim();
                    dirty = true;
                }
            }
            if (dirty) await db.SaveChangesAsync(ct);
        }
    }

    private static async Task SeedSiteSettingsAsync(OsakaDbContext db, CancellationToken ct)
    {
        if (await db.SiteSettings.AnyAsync(x => x.Id == 1, ct)) return;

        var defaultConfig = new
        {
            site = new
            {
                name = "OSAKA SPA",
                slogan = "Hệ thống dưỡng sinh Nhật Bản",
                hotline = "0912 110 729",
                hotlineRaw = "0912110729",
                email = "osakaspa.tambang@gmail.com",
                hours = "08:30 - 21:00 hàng ngày",
                copyright = "Copyright © 2026 OSAKA SPA .All rights reserved. Designed by Vicogroup.vn",
            },
            socials = new[]
            {
                new { id = "facebook", label = "Facebook", href = "https://www.facebook.com/osakaspa", icon = "facebook" },
                new { id = "messenger", label = "Messenger", href = "https://m.me/osakaspa", icon = "messenger" },
                new { id = "tiktok", label = "Tiktok", href = "https://www.tiktok.com/@osakaspa", icon = "tiktok" },
                new { id = "instagram", label = "Instagram", href = "https://www.instagram.com/osakaspa", icon = "instagram" },
                new { id = "youtube", label = "Youtube", href = "https://www.youtube.com/@osakaspa", icon = "youtube" },
                new { id = "gmail", label = "Gmail", href = "mailto:osakaspa.tambang@gmail.com", icon = "gmail" },
            },
            philosophy = new
            {
                script = "Triết lý của chúng tôi",
                title = "Chạm đến sự thư thái – Đánh thức vẻ đẹp từ bên trong",
                paragraph = "OSAKA SPA mang đến không gian chăm sóc sức khỏe và sắc đẹp theo phong cách dưỡng sinh Nhật Bản. Với các liệu trình gội đầu dưỡng sinh, massage trị liệu và chăm sóc da, chúng tôi hướng đến trải nghiệm thư giãn toàn diện, giúp khách hàng tái tạo năng lượng và chăm sóc bản thân mỗi ngày.",
                bullets = new[]
                {
                    "Không gian thư giãn phong cách Nhật Bản.",
                    "Liệu trình chăm sóc đa dạng.",
                    "Đội ngũ nhân viên tận tâm.",
                    "Chi phí hợp lý, minh bạch.",
                },
                image = "/assets/figma/934fa2558456016a.png",
            },
            stats = new[]
            {
                new { value = 10, suffix = "+", label = "Năm kinh nghiệm" },
                new { value = 2500, suffix = "+", label = "Khách hàng tin chọn" },
                new { value = 95, suffix = "%", label = "Mức độ hài lòng" },
                new { value = 25, suffix = "+", label = "Kỹ thuật viên trị liệu" },
            },
            teamBanner = new
            {
                eyebrow = "chuyên môn - tận tâm - chuẩn mực",
                title = "Đôi bàn tay chữa lành mọi mệt nhọc",
                lead = "Đội ngũ hơn 25 kỹ thuật viên được đào tạo bài bản theo phương pháp dưỡng sinh Nhật Bản, luôn tận tâm trong từng liệu trình chăm sóc.",
            },
        };

        db.SiteSettings.Add(new SiteSettingEntity
        {
            Id = 1,
            ConfigJson = JsonSerializer.Serialize(defaultConfig),
            UpdatedAt = DateTimeOffset.UtcNow,
        });
        await db.SaveChangesAsync(ct);
    }
}
