using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Api.Endpoints;

public static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        api.MapGet("/health", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var canConnect = await db.Database.CanConnectAsync(ct);
            return canConnect
                ? Results.Ok(new { status = "ok", database = db.Database.ProviderName, time = BookingLogic.NowVietnam().ToString("O") })
                : Results.Problem("Cannot connect to database", statusCode: 503);
        });

        api.MapGet("/catalog", async (HttpContext http, OsakaDbContext db, CancellationToken ct) =>
        {
            http.Response.Headers.CacheControl = "no-store";
            var branches = await db.Branches.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            var services = await db.ServiceCategories.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            var treatments = await db.Treatments.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            var promotions = await db.Promotions.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            var testimonials = await db.Testimonials.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            var articles = await db.Articles.AsNoTracking().Where(x => x.IsActive).OrderByDescending(x => x.Date).ThenBy(x => x.SortOrder).ToListAsync(ct);
            var faqs = await db.Faqs.AsNoTracking().OrderBy(x => x.SortOrder).ThenBy(x => x.Id).ToListAsync(ct);
            var siteSetting = await db.SiteSettings.AsNoTracking().FirstOrDefaultAsync(x => x.Id == 1, ct);
            JsonElement? siteConfig = null;
            if (siteSetting is not null && !string.IsNullOrWhiteSpace(siteSetting.ConfigJson))
            {
                using var doc = JsonDocument.Parse(siteSetting.ConfigJson);
                siteConfig = doc.RootElement.Clone();
            }

            return Results.Ok(new CatalogDto(
                branches.Select(x => x.ToDto()).ToList(),
                services.Select(x => x.ToDto()).ToList(),
                treatments.Select(x => x.ToDto()).ToList(),
                promotions.Select(x => x.ToDto()).ToList(),
                testimonials.Select(x => x.ToDto()).ToList(),
                articles.Select(x => x.ToDto()).ToList(),
                faqs.Select(x => x.ToDto()).ToList(),
                siteConfig));
        });

        api.MapGet("/branches", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var list = await db.Branches.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/services", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var list = await db.ServiceCategories.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/services/{slug}", async (string slug, OsakaDbContext db, CancellationToken ct) =>
        {
            var item = await db.ServiceCategories.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug, ct);
            return item is null ? Results.NotFound() : Results.Ok(item.ToDto());
        });

        api.MapGet("/treatments", async (string? tab, string? gender, string? sort, string? q, OsakaDbContext db, CancellationToken ct) =>
        {
            var queryable = db.Treatments.AsNoTracking().OrderBy(x => x.SortOrder).AsQueryable();
            if (!string.IsNullOrWhiteSpace(tab) && tab != "all")
                queryable = queryable.Where(t => t.CategoryId == tab);
            if (!string.IsNullOrWhiteSpace(gender) && gender != "all")
                queryable = queryable.Where(t => t.Gender == null || t.Gender == gender);

            var list = await queryable.ToListAsync(ct);

            if (!string.IsNullOrWhiteSpace(q))
            {
                list = TextSearch.Search(list, q, t => (t.Name, t.Description, null));
            }
            else
            {
                list = sort switch
                {
                    "price-asc" => list.OrderBy(t => t.Price > 0 ? t.Price : int.MaxValue).ThenBy(t => t.Duration).ToList(),
                    "price-desc" => list.OrderByDescending(t => t.Price).ThenBy(t => t.Duration).ToList(),
                    "duration" => list.OrderBy(t => t.Duration).ThenBy(t => t.Price).ToList(),
                    _ => list.OrderByDescending(t => t.Popular).ThenBy(t => t.SortOrder).ToList(),
                };
            }

            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/promotions", async (bool? activeOnly, OsakaDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            var list = await db.Promotions.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            if (activeOnly == true)
            {
                var today = BookingLogic.NowVietnam(clock).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                list = list.Where(p => string.Compare(p.ValidUntil, today, StringComparison.Ordinal) >= 0).ToList();
            }
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/testimonials", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var list = await db.Testimonials.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/articles", async (string? cat, string? q, OsakaDbContext db, CancellationToken ct) =>
        {
            var list = await db.Articles.AsNoTracking().Where(x => x.IsActive).OrderByDescending(x => x.Date).ThenBy(x => x.SortOrder).ToListAsync(ct);
            if (!string.IsNullOrWhiteSpace(cat) && cat != "Tất cả")
                list = list.Where(a => a.Category == cat).ToList();
            if (!string.IsNullOrWhiteSpace(q))
                list = TextSearch.Search(list, q, a => (a.Title, a.Excerpt, [a.Category]));
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/articles/{slug}", async (string slug, OsakaDbContext db, CancellationToken ct) =>
        {
            var item = await db.Articles.AsNoTracking().FirstOrDefaultAsync(x => x.Slug == slug && x.IsActive, ct);
            return item is null ? Results.NotFound() : Results.Ok(item.ToDto());
        });

        api.MapGet("/faqs", async (OsakaDbContext db, CancellationToken ct) =>
        {
            var list = await db.Faqs.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct);
            return Results.Ok(list.Select(x => x.ToDto()));
        });

        api.MapGet("/search", async (string? q, OsakaDbContext db, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2)
                return Results.Ok(new SearchResponseDto([], [], []));

            var services = await db.ServiceCategories.AsNoTracking().Where(x => x.Featured).OrderBy(x => x.SortOrder).ToListAsync(ct);
            var activeSlugs = services.Select(s => s.Slug).ToHashSet(StringComparer.Ordinal);
            var treatments = (await db.Treatments.AsNoTracking().OrderBy(x => x.SortOrder).ToListAsync(ct))
                .Where(t => activeSlugs.Contains(t.CategoryId))
                .ToList();
            var articles = await db.Articles.AsNoTracking().Where(x => x.IsActive).OrderByDescending(x => x.Date).ThenBy(x => x.SortOrder).ToListAsync(ct);

            var matchedServices = TextSearch.Search(services, q, s =>
            {
                string? lead = null;
                try
                {
                    using var doc = JsonDocument.Parse(s.IntroJson);
                    if (doc.RootElement.TryGetProperty("lead", out var l)) lead = l.GetString();
                }
                catch { /* ignore */ }
                return (s.Name, s.ShortDesc, lead is null ? null : [lead]);
            }).Take(5).Select(x => x.ToDto()).ToList();

            var matchedTreatments = TextSearch.Search(treatments, q, t => (t.Name, t.Description, null))
                .Take(6).Select(x => x.ToDto()).ToList();

            var matchedArticles = TextSearch.Search(articles, q, a => (a.Title, a.Excerpt, [a.Category]))
                .Take(5).Select(x => x.ToDto()).ToList();

            return Results.Ok(new SearchResponseDto(matchedServices, matchedTreatments, matchedArticles));
        });
    }
}
