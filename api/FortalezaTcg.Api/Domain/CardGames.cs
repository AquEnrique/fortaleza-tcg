namespace FortalezaTcg.Api.Domain;

public sealed record PoolCard(
    string Name,
    string Desc,
    string Type,
    int? Atk,
    int? Def,
    int? LinkVal,
    string Race,
    string? Attribute,
    string? Archetype,
    IReadOnlyList<string> SetNames,
    IReadOnlyList<long> ImageIds)
{
    public bool IsMonster => Type.Contains("Monster");
    /// <summary>Normal monster: its text is flavor, not an effect.</summary>
    public bool IsVanilla => IsMonster && Type.Contains("Normal");
}

public sealed record Clue(string Label, string Value);

/// <param name="Origin">CSS transform-origin, in % of the art.</param>
public sealed record Zone(double Scale, string Origin);

/// <summary>Per-game rules of the Dinámicas: which cards each accepts and the clues it gives.</summary>
public static class CardGames
{
    public const string Zoom = "zoom";
    public const string AdivinaEfecto = "adivina-efecto";
    private const string Redacted = "▇▇▇";

    /// <summary>Zoom per clue: each zone shows a bit more of the art than the one before.</summary>
    private static readonly double[] ZoomScales = [6, 4.5, 3.3, 2.4, 1.7];
    private const double MinZoneDistance = 35;

    private static readonly Dictionary<string, Func<PoolCard, bool>> AcceptedCards = new()
    {
        ["pinturillo"] = _ => true,
        ["mimica"] = _ => true,
        [Zoom] = _ => true,
        ["quien-es"] = card => card.IsMonster,
        [AdivinaEfecto] = card => !card.IsVanilla,
        // Skips "?" ATK, which the API sends as null or a negative number.
        ["mas-o-menos"] = card => card is { IsMonster: true, Atk: >= 0 },
    };

    public static Func<PoolCard, bool> Accepts(string? game) =>
        AcceptedCards.GetValueOrDefault(game ?? "") ?? throw new DomainException("Ese juego no existe.");

    public static string RedactName(PoolCard card) =>
        card.Desc.Replace(card.Name, Redacted, StringComparison.OrdinalIgnoreCase);

    /// <summary>One zone per clue, each kept away from the previous one so it shows something new.</summary>
    public static IReadOnlyList<Zone> Zones(Random random)
    {
        var zones = new List<Zone>();
        (int X, int Y)? previous = null;
        foreach (var scale in ZoomScales)
        {
            var spot = Pick();
            for (var tries = 0; tries < 20 && previous is { } p && Distance(spot, p) < MinZoneDistance; tries++) spot = Pick();
            zones.Add(new Zone(scale, $"{spot.X}% {spot.Y}%"));
            previous = spot;
        }
        return zones;

        (int X, int Y) Pick() => (random.Next(10, 91), random.Next(10, 91));
        static double Distance((int X, int Y) a, (int X, int Y) b) => Math.Sqrt(Math.Pow(a.X - b.X, 2) + Math.Pow(a.Y - b.Y, 2));
    }

    /// <summary>The three clues of a card, in random order.</summary>
    /// <param name="setDates">Set name -> TCG release date (YYYY-MM-DD).</param>
    public static IReadOnlyList<Clue> Clues(PoolCard card, IReadOnlyDictionary<string, string> setDates, Random random)
    {
        var expansion = new Clue("Expansión de salida", FirstSet(card, setDates));
        Clue[] clues = card.IsMonster
            ?
            [
                new("ATK / DEF", $"ATK {Stat(card.Atk)} / {(card.LinkVal is { } link ? $"LINK-{link}" : $"DEF {Stat(card.Def)}")}"),
                new("Tipo y atributo", $"{card.Race} · {CardLabels.Attribute(card.Attribute ?? "—")}"),
                expansion,
            ]
            :
            [
                new("Tipo de carta", $"{(card.Type.StartsWith("Spell") ? "Mágica" : "Trampa")} {CardLabels.Property(card.Race)}"),
                new("Arquetipo", card.Archetype ?? "No pertenece a un arquetipo"),
                expansion,
            ];
        random.Shuffle(clues);
        return clues;
    }

    private static string FirstSet(PoolCard card, IReadOnlyDictionary<string, string> setDates)
    {
        if (card.SetNames.Count == 0) return "Solo salió en OCG";
        var first = card.SetNames.Where(setDates.ContainsKey).MinBy(name => setDates[name], StringComparer.Ordinal);
        return first is null ? "Desconocida" : $"{first} ({setDates[first][..4]})";
    }

    private static string Stat(int? value) => value is >= 0 ? value.Value.ToString() : "?";
}
