using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;

namespace FortalezaTcg.Api.Services;

/// <summary>Someone else changed the tournament since the client last saw it.</summary>
public sealed class ConflictException(TournamentView latest) : Exception
{
    public TournamentView Latest { get; } = latest;
}

/// <summary>Reads and changes the stored tournament. Changes run one at a time and are pushed to every client.</summary>
public sealed class TournamentService(IJsonStore store, EventHub events, TimeProvider time)
{
    public const string EventName = "tournament";
    private const string Path = "torneo";
    private readonly SemaphoreSlim gate = new(1, 1);

    public async Task<TournamentView> GetAsync() => Standings.BuildView(await LoadAsync());

    /// <summary>For changes that only make sense on the state the user was looking at.</summary>
    /// <param name="version">FechaGuardado of that state.</param>
    public Task<TournamentView> ApplyAsync(string? version, Func<Tournament, Tournament> command) => ExecuteAsync(command, current =>
    {
        if ((current.FechaGuardado ?? "") != (version ?? "")) throw new ConflictException(Standings.BuildView(current));
    });

    /// <summary>For changes that are safe on top of anyone else's, like registering players from two devices.</summary>
    public Task<TournamentView> ApplyToLatestAsync(Func<Tournament, Tournament> command) => ExecuteAsync(command, _ => { });

    private async Task<TournamentView> ExecuteAsync(Func<Tournament, Tournament> command, Action<Tournament> check)
    {
        await gate.WaitAsync();
        try
        {
            var current = await LoadAsync();
            check(current);
            var next = command(current) with { FechaGuardado = NextTimestamp(current.FechaGuardado) };
            // Stored as a JSON string because Firebase drops empty arrays and nulls (rounds: [], playerId2: null).
            await store.PutAsync(Path, JsonSerializer.Serialize(next, Json.Options));
            var view = Standings.BuildView(next);
            events.Publish(EventName, view);
            return view;
        }
        finally
        {
            gate.Release();
        }
    }

    private async Task<Tournament> LoadAsync()
    {
        var stored = await store.GetAsync(Path);
        if (stored.ValueKind == JsonValueKind.String) stored = JsonSerializer.Deserialize<JsonElement>(stored.GetString()!);
        return TournamentCommands.Parse(stored, Json.Options) ?? Tournament.Initial;
    }

    /// <summary>Current time, but always later than the previous save so versions never repeat or go back.</summary>
    private string NextTimestamp(string? previous)
    {
        var now = time.GetUtcNow();
        if (DateTimeOffset.TryParse(previous, out var last) && now <= last) now = last.AddMilliseconds(1);
        return now.UtcDateTime.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'");
    }
}
