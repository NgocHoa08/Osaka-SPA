using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using OsakaSpa.Api.Data;
using OsakaSpa.Api.Endpoints;
using OsakaSpa.Api.Services;

var builder = WebApplication.CreateBuilder(args);

// Honor PORT environment variable on Docker PaaS platforms (Render, Railway, Fly.io)
var envPort = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(envPort) && string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{envPort}");
}

// Core services
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddOpenApi();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Server=.\\SQLEXPRESS;Database=OsakaSpa;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True";

builder.Services.AddDbContext<OsakaDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddSingleton<OrderNotificationHub>();
builder.Services.AddSingleton<IEmailTransport, MailKitEmailTransport>();
builder.Services.AddSingleton<EmailService>();
builder.Services.AddScoped<BookingService>();
builder.Services.AddScoped<AuthService>();

// JWT Authentication
var jwtKey = builder.Configuration["Jwt:Key"] ?? throw new InvalidOperationException("Jwt:Key is missing");
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "OsakaSpa.Api";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "OsakaSpa.Web";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1),
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("SuperAdminOnly", p => p.RequireRole("SuperAdmin"));

// CORS for React frontend (local dev + Vercel / custom domain via CORS_ALLOWED_ORIGINS env var)
var configuredOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
var envOriginsRaw = Environment.GetEnvironmentVariable("CORS_ALLOWED_ORIGINS") ?? "";
var envOrigins = envOriginsRaw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
var allowedOrigins = configuredOrigins
    .Concat(envOrigins)
    .Select(o => o.Trim().TrimEnd('/'))
    .Where(o => o.Length > 0)
    .Distinct(StringComparer.OrdinalIgnoreCase)
    .ToArray();

if (allowedOrigins.Length == 0)
    allowedOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.SetIsOriginAllowed(origin =>
            {
                var norm = origin.TrimEnd('/');
                foreach (var pattern in allowedOrigins)
                {
                    if (string.Equals(pattern, norm, StringComparison.OrdinalIgnoreCase)) return true;
                    if (pattern.StartsWith("https://*.", StringComparison.OrdinalIgnoreCase))
                    {
                        var suffix = pattern["https://*".Length..]; // ".vercel.app"
                        if (norm.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                            norm.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                            return true;
                    }
                }
                return false;
            })
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

// Auto-migrate MSSQL schema & seed initial catalog + admin account
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<OsakaDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("DbSeeder");
    await DbSeeder.SeedAsync(db, app.Configuration, logger);
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

app.MapCatalogEndpoints();
app.MapBookingEndpoints();
app.MapAdminEndpoints();

app.Run();

public partial class Program;
