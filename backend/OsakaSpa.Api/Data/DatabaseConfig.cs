using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace OsakaSpa.Api.Data;

public static class DatabaseConfig
{
    private const string DefaultLocalSqlServer =
        "Server=.\\SQLEXPRESS;Database=OsakaSpa;Trusted_Connection=True;TrustServerCertificate=True;MultipleActiveResultSets=True";

    public static (string Provider, string ConnectionString) Resolve(IConfiguration config, string? envDatabaseUrl = null)
    {
        var raw = !string.IsNullOrWhiteSpace(envDatabaseUrl)
            ? envDatabaseUrl.Trim()
            : (Environment.GetEnvironmentVariable("DATABASE_URL") ?? "").Trim();

        if (string.IsNullOrEmpty(raw))
        {
            raw = (config.GetConnectionString("DefaultConnection") ?? DefaultLocalSqlServer).Trim();
        }

        if (raw.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) ||
            raw.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
        {
            return ("PostgreSQL", ParsePostgresUri(raw));
        }

        var explicitProvider = (config["Database:Provider"] ?? "").Trim();
        if (explicitProvider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase) ||
            explicitProvider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) ||
            raw.Contains("Host=", StringComparison.OrdinalIgnoreCase))
        {
            return ("PostgreSQL", raw);
        }

        return ("SqlServer", raw);
    }

    /// <summary>Converts a Render/Neon/Supabase postgres:// or postgresql:// URI into an Npgsql connection string.</summary>
    public static string ParsePostgresUri(string uriString)
    {
        var uri = new Uri(uriString);
        var userInfo = uri.UserInfo.Split(':', 2);
        var username = userInfo.Length > 0 ? Uri.UnescapeDataString(userInfo[0]) : "";
        var password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : "";
        var database = uri.AbsolutePath.TrimStart('/');

        var sslMode = SslMode.Prefer;
        if (!string.IsNullOrEmpty(uri.Query))
        {
            foreach (var pair in uri.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
            {
                var kv = pair.Split('=', 2);
                if (kv.Length == 2 && kv[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase))
                {
                    sslMode = kv[1].ToLowerInvariant() switch
                    {
                        "disable" => SslMode.Disable,
                        "allow" => SslMode.Allow,
                        "prefer" => SslMode.Prefer,
                        "require" => SslMode.Require,
                        "verify-ca" => SslMode.VerifyCA,
                        "verify-full" => SslMode.VerifyFull,
                        _ => SslMode.Prefer,
                    };
                }
            }
        }

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Database = database,
            Username = username,
            Password = password,
            SslMode = sslMode,
            Pooling = true,
        };
        return builder.ConnectionString;
    }

    public static void ConfigureDbContext(DbContextOptionsBuilder options, IConfiguration config)
    {
        var (provider, connStr) = Resolve(config);
        if (provider == "PostgreSQL")
        {
            options.UseNpgsql(connStr);
        }
        else
        {
            options.UseSqlServer(connStr);
        }
    }
}
