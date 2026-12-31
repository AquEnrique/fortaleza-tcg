using System.Globalization;
using System.Text.RegularExpressions;

namespace FortalezaTcg.Api.Domain;

/// <param name="Points">Points by date (yyyy-MM-dd). Empty for someone listed who hasn't scored.</param>
public sealed record PlayerResults(string Name, IReadOnlyDictionary<string, decimal> Points);

/// <param name="Points">null removes the player's points on that date.</param>
public sealed record PointsInput(string? Name, decimal? Points);

/// <param name="Position">Shared by players with the same total.</param>
/// <param name="Points">One per date of the month, in the same order; null when the player has none that day.</param>
public sealed record RankingRow(int Position, string Name, IReadOnlyList<decimal?> Points, decimal Total);

/// <param name="Month">yyyy-MM.</param>
public sealed record MonthRanking(string Month, IReadOnlyList<DateOnly> Dates, IReadOnlyList<RankingRow> Rows);

/// <param name="Months">Newest first.</param>
/// <param name="Players">Everyone who has ever been in a month.</param>
public sealed record ResultsView(IReadOnlyList<MonthRanking> Months, IReadOnlyList<string> Players);

/// <summary>Monthly rankings, stored as the players of each month (yyyy-MM). A month exists while it has players.</summary>
public static partial class MonthlyResults
{
    private const int MaxNameLength = 100;
    private const decimal MaxPoints = 1000;
    private const string DateFormat = "yyyy-MM-dd";
    private static readonly CultureInfo Spanish = CultureInfo.GetCultureInfo("es");

    [GeneratedRegex(@"\s+")]
    private static partial Regex Whitespace();

    public static ResultsView BuildView(IReadOnlyDictionary<string, List<PlayerResults>> months) => new(
        months.OrderByDescending(m => m.Key, StringComparer.Ordinal).Select(m => Rank(m.Key, m.Value)).ToList(),
        months.Values.SelectMany(players => players).Select(p => p.Name).Distinct()
            .Order(StringComparer.Create(Spanish, false)).ToList());

    /// <summary>Sets a player's points on a date, adding the player if needed. Null points removes them, and also
    /// the player once they have none left that month.</summary>
    public static Dictionary<string, List<PlayerResults>> SetPoints(
        IReadOnlyDictionary<string, List<PlayerResults>> months, DateOnly date, string? name, decimal? points)
    {
        name = Whitespace().Replace(name ?? "", " ").Trim().ToUpperInvariant();
        if (name.Length == 0) throw new DomainException("El nombre no puede estar vacío.");
        if (name.Length > MaxNameLength) throw new DomainException($"El nombre no puede pasar de {MaxNameLength} caracteres.");
        if (date.Year is < 2000 or > 2100) throw new DomainException("La fecha no es válida.");
        if (points is < 0 or > MaxPoints) throw new DomainException($"Los puntos deben estar entre 0 y {MaxPoints}.");

        // "Álvaro" typed on a phone is the ALVARO already on the list.
        name = months.Values.SelectMany(p => p).Select(p => p.Name).FirstOrDefault(n => SameName(n, name)) ?? name;

        var month = date.ToString("yyyy-MM", CultureInfo.InvariantCulture);
        var day = date.ToString(DateFormat, CultureInfo.InvariantCulture);
        var players = months.GetValueOrDefault(month)?.ToList() ?? [];
        var index = players.FindIndex(p => p.Name == name);
        var scores = index == -1 ? [] : new Dictionary<string, decimal>(players[index].Points);

        if (points is { } value) scores[day] = Math.Round(value, 2);
        else if (index == -1 || (!scores.Remove(day) && scores.Count > 0))
            throw new DomainException($"{name} no tiene puntos en esa fecha.");

        if (index == -1) players.Add(new PlayerResults(name, scores));
        else if (points is null && scores.Count == 0) players.RemoveAt(index);
        else players[index] = new PlayerResults(name, scores);

        var next = new Dictionary<string, List<PlayerResults>>(months) { [month] = players };
        if (players.Count == 0) next.Remove(month);
        return next;
    }

    private static bool SameName(string a, string b) =>
        Spanish.CompareInfo.Compare(a, b, CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) == 0;

    private static MonthRanking Rank(string month, List<PlayerResults> players)
    {
        var days = players.SelectMany(p => p.Points.Keys).Distinct().Order(StringComparer.Ordinal).ToList();
        var totals = players.Select(p => p.Points.Values.Sum()).ToList();
        // OrderBy is stable: ties stay in the order the players were added.
        var rows = players.Zip(totals).OrderByDescending(p => p.Second).Select(p => new RankingRow(
            1 + totals.Count(t => t > p.Second),
            p.First.Name,
            days.Select(day => p.First.Points.TryGetValue(day, out var value) ? value : (decimal?)null).ToList(),
            p.Second)).ToList();
        return new MonthRanking(month, days.Select(d => DateOnly.ParseExact(d, DateFormat, CultureInfo.InvariantCulture)).ToList(), rows);
    }
}
