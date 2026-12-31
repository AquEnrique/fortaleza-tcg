using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace FortalezaTcg.Api.Services;

public sealed record Session(string User, string Token);

/// <summary>Users come from Auth:Users (name -> password hash). Tokens are signed rather than stored, so with a
/// fixed Auth:Key they outlive the server going to sleep; without one, restarting logs everyone out.</summary>
public sealed class AuthService(IConfiguration configuration, TimeProvider time)
{
    private const int Iterations = 600_000;
    private const int HashLength = 32;
    private static readonly TimeSpan TokenLifetime = TimeSpan.FromDays(7);

    private readonly Dictionary<string, string> users = new(
        configuration.GetSection("Auth:Users").Get<Dictionary<string, string>>() ?? [], StringComparer.OrdinalIgnoreCase);
    private readonly byte[] key = configuration["Auth:Key"] is { Length: > 0 } configured
        ? Encoding.UTF8.GetBytes(configured)
        : RandomNumberGenerator.GetBytes(32);

    /// <summary>What goes in Auth:Users: salt.hash, both in base64.</summary>
    public static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(Derive(password, salt))}";
    }

    public Session Login(string? user, string? password)
    {
        user = user?.Trim() ?? "";
        if (!users.TryGetValue(user, out var stored) || !Verify(password ?? "", stored))
            throw new UnauthorizedAccessException("Usuario o contraseña incorrectos.");
        var name = users.Keys.First(u => u.Equals(user, StringComparison.OrdinalIgnoreCase));
        var expires = time.GetUtcNow().Add(TokenLifetime).ToUnixTimeSeconds().ToString(CultureInfo.InvariantCulture);
        var payload = $"{Convert.ToHexString(Encoding.UTF8.GetBytes(name))}.{expires}";
        return new Session(name, $"{payload}.{Sign(payload, stored)}");
    }

    /// <summary>Throws unless the Authorization header carries a valid token.</summary>
    public void Require(string? header)
    {
        if (!IsValid(header)) throw new UnauthorizedAccessException("Inicia sesión para continuar.");
    }

    private bool IsValid(string? header)
    {
        const string scheme = "Bearer ";
        if (header is null || !header.StartsWith(scheme, StringComparison.OrdinalIgnoreCase)) return false;
        if (header[scheme.Length..].Split('.') is not [var user, var expires, var signature]) return false;
        // The signature is checked for whichever user it belongs to, before trusting anything in the token.
        foreach (var (name, stored) in users)
        {
            if (Convert.ToHexString(Encoding.UTF8.GetBytes(name)) != user) continue;
            return CryptographicOperations.FixedTimeEquals(
                    Encoding.UTF8.GetBytes(Sign($"{user}.{expires}", stored)), Encoding.UTF8.GetBytes(signature))
                && long.Parse(expires, CultureInfo.InvariantCulture) > time.GetUtcNow().ToUnixTimeSeconds();
        }
        return false;
    }

    /// <summary>Includes the password hash, so changing a password ends that user's sessions.</summary>
    private string Sign(string payload, string passwordHash) =>
        Convert.ToHexString(HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{payload}.{passwordHash}")));

    private static bool Verify(string password, string stored) =>
        stored.Split('.') is [var salt, var hash]
        && CryptographicOperations.FixedTimeEquals(Derive(password, Convert.FromBase64String(salt)), Convert.FromBase64String(hash));

    private static byte[] Derive(string password, byte[] salt) =>
        Rfc2898DeriveBytes.Pbkdf2(password, salt, Iterations, HashAlgorithmName.SHA256, HashLength);
}
