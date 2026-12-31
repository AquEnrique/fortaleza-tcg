using System.Text.Json.Serialization;
using FortalezaTcg.Api.Domain;

namespace FortalezaTcg.Api.Infrastructure;

public interface ICardCatalog
{
    Task<IReadOnlyList<PoolCard>> GetByNamesAsync(IEnumerable<string> names);
    Task<IReadOnlyList<PoolCard>> GetRandomAsync(int count);
    /// <summary>Set name -> TCG release date (YYYY-MM-DD).</summary>
    Task<IReadOnlyDictionary<string, string>> GetSetDatesAsync();
}

public sealed class YgoProDeckClient(HttpClient http) : ICardCatalog
{
    private sealed record ApiResponse(List<ApiCard>? Data);
    private sealed record ApiImage(long Id);
    private sealed record ApiCardSet([property: JsonPropertyName("set_name")] string SetName);
    private sealed record ApiSet(
        [property: JsonPropertyName("set_name")] string SetName,
        [property: JsonPropertyName("tcg_date")] string? TcgDate);
    private sealed record ApiCard(
        string Name, string Type, string Desc, string Race, int? Atk, int? Def, int? LinkVal, string? Attribute, string? Archetype,
        [property: JsonPropertyName("card_sets")] List<ApiCardSet>? CardSets,
        [property: JsonPropertyName("card_images")] List<ApiImage> CardImages);

    public Task<IReadOnlyList<PoolCard>> GetByNamesAsync(IEnumerable<string> names) =>
        FetchAsync($"name={Uri.EscapeDataString(string.Join('|', names))}");

    public Task<IReadOnlyList<PoolCard>> GetRandomAsync(int count) =>
        FetchAsync($"num={count}&offset=0&sort=random&cachebust={DateTime.UtcNow.Ticks}");

    public async Task<IReadOnlyDictionary<string, string>> GetSetDatesAsync()
    {
        var sets = await http.GetFromJsonAsync<List<ApiSet>>("cardsets.php") ?? [];
        var dates = new Dictionary<string, string>();
        foreach (var set in sets)
            if (set.TcgDate is { Length: >= 4 } date) dates[set.SetName] = date;
        return dates;
    }

    private async Task<IReadOnlyList<PoolCard>> FetchAsync(string query)
    {
        var response = await http.GetFromJsonAsync<ApiResponse>($"cardinfo.php?{query}");
        if (response?.Data is not { Count: > 0 } cards) throw new HttpRequestException("YGOPRODeck returned no cards.");
        return cards
            .Where(c => c.Type is not ("Token" or "Skill Card"))
            .Select(c => new PoolCard(
                c.Name, c.Desc, c.Type, c.Atk, c.Def, c.LinkVal, c.Race, c.Attribute, c.Archetype,
                (c.CardSets ?? []).Select(s => s.SetName).Distinct().ToList(),
                c.CardImages.Select(i => i.Id).ToList()))
            .ToList();
    }
}
