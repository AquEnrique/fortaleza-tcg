using System.Text.Json;
using System.Text.RegularExpressions;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;

namespace FortalezaTcg.Api.Services;

public sealed record Assignment(string Persona, string Destinatario);

/// <summary>Reads the draw stored by scripts/amigo-secreto-seed.mjs.</summary>
public sealed partial class AmigoSecretoService(IJsonStore store)
{
    private const int CodeLength = 8;

    [GeneratedRegex("[^A-Z0-9]")]
    private static partial Regex NotCode();

    public async Task<IReadOnlyList<string>> GetParticipantsAsync()
    {
        var stored = await store.GetAsync("amigo-secreto/participantes");
        return stored.ValueKind == JsonValueKind.Array ? stored.Deserialize<List<string>>()! : [];
    }

    /// <summary>Codes are stored in uppercase; case, spaces and hyphens in the input don't matter.</summary>
    public async Task<Assignment> RevealAsync(string? input)
    {
        var code = NotCode().Replace((input ?? "").ToUpperInvariant(), "");
        if (code.Length != CodeLength) throw new DomainException($"El código debe tener {CodeLength} caracteres.");
        var stored = await store.GetAsync($"amigo-secreto/codigos/{code}");
        var assignment = stored.ValueKind == JsonValueKind.Object ? stored.Deserialize<Assignment>(Json.Options) : null;
        return assignment is { Persona.Length: > 0, Destinatario.Length: > 0 }
            ? assignment
            : throw new DomainException("Código no válido.");
    }
}
