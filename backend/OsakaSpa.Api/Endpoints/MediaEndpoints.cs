using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Endpoints;

public static class MediaEndpoints
{
    private const long MaxUploadBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly HashSet<string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/avif",
    };

    private static readonly HashSet<string> AllowedFolders = new(StringComparer.OrdinalIgnoreCase)
    {
        "uploads",
        "services",
        "promotions",
        "articles",
        "reviews",
        "space",
    };

    public static void MapMediaEndpoints(this WebApplication app)
    {
        // Public binary image delivery with immutable caching
        app.MapGet("/api/media/{id}", async (string id, HttpContext http, OsakaDbContext db, CancellationToken ct) =>
        {
            var cleanId = id.Trim();
            if (cleanId.Length == 0 || cleanId.Length > 64) return Results.NotFound();

            var etag = $"\"{cleanId}\"";
            if (http.Request.Headers.IfNoneMatch.Any(v => string.Equals(v, etag, StringComparison.Ordinal)))
            {
                http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
                http.Response.Headers.ETag = etag;
                return Results.StatusCode(StatusCodes.Status304NotModified);
            }

            var item = await db.MediaAssets
                .AsNoTracking()
                .Where(x => x.Id == cleanId)
                .Select(x => new { x.ContentType, x.Data })
                .FirstOrDefaultAsync(ct);

            if (item is null) return Results.NotFound();

            http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
            http.Response.Headers.ETag = etag;
            return Results.File(item.Data, item.ContentType);
        }).AllowAnonymous();

        var admin = app.MapGroup("/api/admin/media").RequireAuthorization();

        // List uploaded media metadata (without binary payloads)
        admin.MapGet("", async (string? folder, OsakaDbContext db, CancellationToken ct) =>
        {
            var query = db.MediaAssets.AsNoTracking();
            if (!string.IsNullOrWhiteSpace(folder) && !string.Equals(folder, "all", StringComparison.OrdinalIgnoreCase))
            {
                var norm = folder.Trim().ToLowerInvariant();
                query = query.Where(x => x.Folder == norm);
            }

            var rows = await query
                .Select(x => new
                {
                    x.Id,
                    x.FileName,
                    x.Title,
                    x.Folder,
                    x.ContentType,
                    x.SizeBytes,
                    x.Width,
                    x.Height,
                    x.UploadedBy,
                    x.CreatedAt,
                })
                .ToListAsync(ct);

            var ordered = rows
                .OrderByDescending(x => x.CreatedAt)
                .Select(x => new MediaAssetDto(
                    x.Id,
                    $"/api/media/{x.Id}",
                    x.FileName,
                    x.Title,
                    x.Folder,
                    x.ContentType,
                    x.SizeBytes,
                    x.Width,
                    x.Height,
                    x.UploadedBy,
                    x.CreatedAt.ToString("O")
                ))
                .ToList();

            return Results.Ok(ordered);
        });

        // Upload an image into DB Media Library
        admin.MapPost("", async (HttpRequest req, ClaimsPrincipal user, OsakaDbContext db, TimeProvider clock, CancellationToken ct) =>
        {
            if (!req.HasFormContentType)
                return Results.BadRequest(new { message = "Vui lòng gửi ảnh dưới dạng multipart/form-data." });

            var form = await req.ReadFormAsync(ct);
            var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
            if (file is null || file.Length == 0)
                return Results.BadRequest(new { message = "Vui lòng chọn tệp ảnh cần tải lên." });

            if (file.Length > MaxUploadBytes)
                return Results.BadRequest(new { message = "Ảnh vượt quá dung lượng tối đa 5MB." });

            var contentType = (file.ContentType ?? "").Trim().ToLowerInvariant();
            if (contentType == "image/jpg") contentType = "image/jpeg";
            if (!AllowedTypes.Contains(contentType))
                return Results.BadRequest(new { message = "Chỉ hỗ trợ định dạng ảnh JPG, PNG, WEBP, GIF hoặc AVIF." });

            await using var ms = new MemoryStream((int)Math.Min(file.Length, MaxUploadBytes));
            await file.CopyToAsync(ms, ct);
            var bytes = ms.ToArray();

            if (!LooksLikeImage(bytes, contentType))
                return Results.BadRequest(new { message = "Nội dung tệp không phải hình ảnh hợp lệ." });

            var rawFileName = Path.GetFileName(file.FileName ?? "image.jpg").Trim();
            if (string.IsNullOrWhiteSpace(rawFileName)) rawFileName = "image.jpg";
            if (rawFileName.Length > 180) rawFileName = rawFileName[..180];

            var rawTitle = form["title"].ToString().Trim();
            if (string.IsNullOrWhiteSpace(rawTitle))
                rawTitle = Path.GetFileNameWithoutExtension(rawFileName).Replace('-', ' ').Replace('_', ' ').Trim();
            if (string.IsNullOrWhiteSpace(rawTitle)) rawTitle = "Ảnh tải lên";
            if (rawTitle.Length > 180) rawTitle = rawTitle[..180];

            var folder = form["folder"].ToString().Trim().ToLowerInvariant();
            if (!AllowedFolders.Contains(folder)) folder = "uploads";

            _ = int.TryParse(form["width"].ToString(), out var width);
            _ = int.TryParse(form["height"].ToString(), out var height);

            var now = clock.GetUtcNow();
            var id = $"med-{now:yyMMdd}-{Guid.NewGuid():N}"[..19];
            var uploadedBy = user.Identity?.Name ?? "admin";

            var entity = new MediaAssetEntity
            {
                Id = id,
                FileName = rawFileName,
                Title = rawTitle,
                Folder = folder,
                ContentType = contentType,
                SizeBytes = bytes.LongLength,
                Width = Math.Clamp(width, 0, 10000),
                Height = Math.Clamp(height, 0, 10000),
                Data = bytes,
                UploadedBy = uploadedBy,
                CreatedAt = now,
            };

            db.MediaAssets.Add(entity);
            await db.SaveChangesAsync(ct);

            var dto = new MediaAssetDto(
                entity.Id,
                $"/api/media/{entity.Id}",
                entity.FileName,
                entity.Title,
                entity.Folder,
                entity.ContentType,
                entity.SizeBytes,
                entity.Width,
                entity.Height,
                entity.UploadedBy,
                entity.CreatedAt.ToString("O")
            );

            return Results.Created($"/api/media/{entity.Id}", dto);
        }).DisableAntiforgery();

        // Update metadata (title / folder)
        admin.MapPut("/{id}", async (string id, UpdateMediaAssetRequest req, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.MediaAssets.FirstOrDefaultAsync(x => x.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy ảnh." });

            var title = (req.Title ?? "").Trim();
            if (string.IsNullOrWhiteSpace(title))
                return Results.BadRequest(new { message = "Tên ảnh không được để trống." });

            var folder = (req.Folder ?? "").Trim().ToLowerInvariant();
            if (!AllowedFolders.Contains(folder)) folder = entity.Folder;

            entity.Title = title.Length > 180 ? title[..180] : title;
            entity.Folder = folder;
            await db.SaveChangesAsync(ct);

            return Results.Ok(new MediaAssetDto(
                entity.Id,
                $"/api/media/{entity.Id}",
                entity.FileName,
                entity.Title,
                entity.Folder,
                entity.ContentType,
                entity.SizeBytes,
                entity.Width,
                entity.Height,
                entity.UploadedBy,
                entity.CreatedAt.ToString("O")
            ));
        });

        // Delete uploaded media asset
        admin.MapDelete("/{id}", async (string id, OsakaDbContext db, CancellationToken ct) =>
        {
            var entity = await db.MediaAssets.FirstOrDefaultAsync(x => x.Id == id, ct);
            if (entity is null) return Results.NotFound(new { message = "Không tìm thấy ảnh." });

            db.MediaAssets.Remove(entity);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { message = $"Đã xóa ảnh \"{entity.Title}\" khỏi thư viện." });
        });
    }

    private static bool LooksLikeImage(byte[] bytes, string contentType)
    {
        if (bytes.Length < 4) return false;
        return contentType switch
        {
            "image/jpeg" => bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            "image/png" => bytes.Length >= 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
            "image/gif" => bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46,
            "image/webp" => bytes.Length >= 12 && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
                            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50,
            "image/avif" => bytes.Length >= 12 && bytes[4] == 0x66 && bytes[5] == 0x74 && bytes[6] == 0x79 && bytes[7] == 0x70,
            _ => false,
        };
    }
}
