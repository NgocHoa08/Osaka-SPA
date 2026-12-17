using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

public class AuthService(OsakaDbContext db, IConfiguration config, TimeProvider clock)
{
    private readonly PasswordHasher<AdminUserEntity> _hasher = new();

    public async Task<(LoginResponse? Response, string? Error)> LoginAsync(LoginRequest req, CancellationToken ct = default)
    {
        var username = (req.Username ?? "").Trim();
        if (string.IsNullOrEmpty(username) || string.IsNullOrEmpty(req.Password))
            return (null, "Sai tên đăng nhập hoặc mật khẩu");

        var usernameLower = username.ToLowerInvariant();
        var user = await db.AdminUsers.Include(u => u.Branch)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == usernameLower, ct);
        if (user is null) return (null, "Sai tên đăng nhập hoặc mật khẩu");

        var result = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.Password);
        if (result == PasswordVerificationResult.Failed)
            return (null, "Sai tên đăng nhập hoặc mật khẩu");

        if (!user.IsActive)
            return (null, "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị tổng.");

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _hasher.HashPassword(user, req.Password);
            await db.SaveChangesAsync(ct);
        }

        return (CreateToken(user), null);
    }

    public async Task<(bool Ok, string Message)> ChangePasswordAsync(string username, ChangePasswordRequest req, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.NewPassword) || req.NewPassword.Length < 6)
            return (false, "Mật khẩu mới phải có ít nhất 6 ký tự");

        var user = await db.AdminUsers.FirstOrDefaultAsync(u => u.Username == username, ct);
        if (user is null) return (false, "Không tìm thấy tài khoản");

        var verify = _hasher.VerifyHashedPassword(user, user.PasswordHash, req.CurrentPassword);
        if (verify == PasswordVerificationResult.Failed)
            return (false, "Mật khẩu hiện tại không đúng");

        user.PasswordHash = _hasher.HashPassword(user, req.NewPassword);
        await db.SaveChangesAsync(ct);
        return (true, "Đã cập nhật mật khẩu thành công");
    }

    public string HashPassword(AdminUserEntity user, string rawPassword) => _hasher.HashPassword(user, rawPassword);

    public static bool IsSuperAdmin(ClaimsPrincipal user) =>
        string.Equals(user.FindFirst(ClaimTypes.Role)?.Value, "SuperAdmin", StringComparison.OrdinalIgnoreCase);

    public static string? GetBranchScope(ClaimsPrincipal user)
    {
        if (IsSuperAdmin(user)) return null;
        var branchId = user.FindFirst("branchId")?.Value;
        return string.IsNullOrWhiteSpace(branchId) ? null : branchId;
    }

    private LoginResponse CreateToken(AdminUserEntity user)
    {
        var issuer = config["Jwt:Issuer"] ?? "OsakaSpa.Api";
        var audience = config["Jwt:Audience"] ?? "OsakaSpa.Web";
        var key = config["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is missing");
        var hours = int.TryParse(config["Jwt:ExpireHours"], out var h) ? h : 12;

        var nowUtc = clock.GetUtcNow().UtcDateTime;
        var expires = nowUtc.AddHours(hours);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Username),
            new(ClaimTypes.Name, user.Username),
            new("displayName", user.DisplayName),
            new(ClaimTypes.Role, user.Role),
            new("branchId", user.BranchId ?? ""),
            new("branchName", user.Branch?.Name ?? ""),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
        };

        var creds = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            notBefore: nowUtc,
            expires: expires,
            signingCredentials: creds);

        return new LoginResponse(
            new JwtSecurityTokenHandler().WriteToken(token),
            user.Username,
            user.DisplayName,
            user.Role,
            user.BranchId,
            user.Branch?.Name,
            new DateTimeOffset(expires, TimeSpan.Zero).ToString("O"));
    }
}
