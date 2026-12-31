using System.Text.Json;
using FortalezaTcg.Api.Infrastructure;

namespace FortalezaTcg.Api.Services;

/// <param name="StartTime">Unix ms when the round started; null while stopped.</param>
/// <param name="Now">Server time, so devices with a wrong clock still count down right.</param>
public sealed record ClockState(long? StartTime, long Now);

/// <summary>The round timer shared by every device.</summary>
public sealed class ClockService(IJsonStore store, EventHub events, TimeProvider time)
{
    public const string EventName = "clock";
    private const string Path = "reloj";

    public async Task<ClockState> GetAsync()
    {
        var stored = await store.GetAsync(Path);
        long? startTime = stored.ValueKind == JsonValueKind.Object
            && stored.TryGetProperty("startTime", out var value)
            && value.ValueKind == JsonValueKind.Number ? value.GetInt64() : null;
        return new ClockState(startTime, Now);
    }

    public Task<ClockState> StartAsync() => SetAsync(Now);

    public Task<ClockState> StopAsync() => SetAsync(null);

    private long Now => time.GetUtcNow().ToUnixTimeMilliseconds();

    private async Task<ClockState> SetAsync(long? startTime)
    {
        await store.PutAsync(Path, new { startTime });
        var state = new ClockState(startTime, Now);
        events.Publish(EventName, state);
        return state;
    }
}
