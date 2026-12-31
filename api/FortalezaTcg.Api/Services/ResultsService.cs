using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;

namespace FortalezaTcg.Api.Services;

/// <summary>Reads and changes the monthly results. Changes run one at a time.</summary>
public sealed class ResultsService(IJsonStore store, IWebHostEnvironment environment)
{
    private const string Path = "resultados";
    private readonly SemaphoreSlim gate = new(1, 1);

    public async Task<ResultsView> GetAsync() => MonthlyResults.BuildView(await LoadAsync());

    /// <summary>All of them are saved, or none if any is not valid.</summary>
    public async Task<ResultsView> SetPointsAsync(DateOnly date, IReadOnlyList<PointsInput>? entries)
    {
        await gate.WaitAsync();
        try
        {
            if (entries is not { Count: > 0 }) throw new DomainException("No hay puntos que guardar.");
            var next = entries.Aggregate(await LoadAsync(), (months, entry) =>
                MonthlyResults.SetPoints(months, date, entry.Name, entry.Points));
            // Stored as a JSON string because Firebase drops empty objects (players without points).
            await store.PutAsync(Path, JsonSerializer.Serialize(next, Json.Options));
            return MonthlyResults.BuildView(next);
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>Until the first change is saved, the results are those of Data/initial-results.json.</summary>
    private async Task<Dictionary<string, List<PlayerResults>>> LoadAsync()
    {
        var stored = await store.GetAsync(Path);
        var json = stored.ValueKind switch
        {
            JsonValueKind.String => stored.GetString()!,
            JsonValueKind.Null => await File.ReadAllTextAsync(System.IO.Path.Combine(environment.ContentRootPath, "Data", "initial-results.json")),
            _ => throw new JsonException("The stored results are not readable."),
        };
        return JsonSerializer.Deserialize<Dictionary<string, List<PlayerResults>>>(json, Json.Options)
            ?? throw new JsonException("The stored results are not readable.");
    }
}
