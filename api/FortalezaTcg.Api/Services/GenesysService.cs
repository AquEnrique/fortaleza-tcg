using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;

namespace FortalezaTcg.Api.Services;

/// <param name="GeneratedAt">YYYY-MM-DD the list was pulled, shown so a stale copy is obvious.</param>
public sealed record GenesysInfo(string? GeneratedAt, int Count, GenesysFacets Facets);

/// <summary>The Genesys point list, read once from Data/genesys-cards.json.</summary>
public sealed class GenesysService
{
    private const int MaxLimit = 5000;
    private readonly IReadOnlyList<IndexedCard> cards;

    public GenesysInfo Info { get; }

    public GenesysService(IWebHostEnvironment environment)
    {
        using var file = File.OpenRead(Path.Combine(environment.ContentRootPath, "Data", "genesys-cards.json"));
        var data = JsonSerializer.Deserialize<JsonElement>(file);
        cards = data.GetProperty("cards").EnumerateArray()
            .Select(json => GenesysSearch.Index(json.Deserialize<GenesysCard>(Json.Options)!))
            .ToList();
        Info = new GenesysInfo(data.GetProperty("generatedAt").GetString(), cards.Count, GenesysSearch.CollectFacets(cards));
    }

    public GenesysResults Search(GenesysFilters filters, int limit) =>
        GenesysSearch.Search(cards, filters, Math.Clamp(limit, 1, MaxLimit));
}
