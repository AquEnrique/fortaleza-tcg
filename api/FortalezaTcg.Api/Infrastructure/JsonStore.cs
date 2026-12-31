using System.Collections.Concurrent;
using System.Text.Json;

namespace FortalezaTcg.Api.Infrastructure;

/// <summary>Where state lives: JSON values addressed by path. A missing value reads as JSON null.</summary>
public interface IJsonStore
{
    Task<JsonElement> GetAsync(string path);
    Task PutAsync(string path, object value);
}

/// <summary>Firebase Realtime Database over REST.</summary>
/// <param name="secret">Database secret: gives access to what the database's rules close to everyone else.</param>
public sealed class FirebaseStore(HttpClient http, string? secret) : IJsonStore
{
    private readonly string suffix = string.IsNullOrEmpty(secret) ? ".json" : $".json?auth={Uri.EscapeDataString(secret)}";

    public async Task<JsonElement> GetAsync(string path) => await http.GetFromJsonAsync<JsonElement>(path + suffix);

    public async Task PutAsync(string path, object value)
    {
        using var response = await http.PutAsJsonAsync(path + suffix, value, Json.Options);
        response.EnsureSuccessStatusCode();
    }
}

/// <summary>For development and tests: nothing survives a restart.</summary>
public sealed class InMemoryStore : IJsonStore
{
    private static readonly JsonElement Null = JsonSerializer.SerializeToElement<object?>(null);
    private readonly ConcurrentDictionary<string, JsonElement> values = new();

    public Task<JsonElement> GetAsync(string path) => Task.FromResult(values.GetValueOrDefault(path, Null));

    public Task PutAsync(string path, object value)
    {
        values[path] = JsonSerializer.SerializeToElement(value, Json.Options);
        return Task.CompletedTask;
    }
}
