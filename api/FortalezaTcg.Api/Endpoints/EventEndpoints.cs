using System.Text.Json;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;

namespace FortalezaTcg.Api.Endpoints;

public static class EventEndpoints
{
    /// <summary>Proxies drop connections that stay silent for too long.</summary>
    private static readonly TimeSpan Heartbeat = TimeSpan.FromSeconds(20);

    /// <summary>Server-sent events: the current state on connect, then every change as it happens.</summary>
    public static void MapEvents(this IEndpointRouteBuilder api) => api.MapGet("/events", async (
        HttpContext context, EventHub hub, TournamentService tournament, ClockService clock, IHostApplicationLifetime lifetime) =>
    {
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted, lifetime.ApplicationStopping);
        // Subscribed before reading the state, so a change in between isn't missed.
        using var subscription = hub.Subscribe();
        var initial = new[]
        {
            new ServerEvent(TournamentService.EventName, await tournament.GetAsync()),
            new ServerEvent(ClockService.EventName, await clock.GetAsync()),
        };

        var response = context.Response;
        response.ContentType = "text/event-stream";
        response.Headers.CacheControl = "no-cache";
        response.Headers["X-Accel-Buffering"] = "no";
        try
        {
            foreach (var e in initial) await SendAsync(e);
            var next = subscription.Events.ReadAsync(stop.Token).AsTask();
            while (true)
            {
                if (await Task.WhenAny(next, Task.Delay(Heartbeat, stop.Token)) == next)
                {
                    await SendAsync(await next);
                    next = subscription.Events.ReadAsync(stop.Token).AsTask();
                }
                else
                {
                    stop.Token.ThrowIfCancellationRequested();
                    await response.WriteAsync(": ping\n\n", stop.Token);
                    await response.Body.FlushAsync(stop.Token);
                }
            }
        }
        catch (OperationCanceledException)
        {
            // The client left or the server is shutting down.
        }

        async Task SendAsync(ServerEvent e)
        {
            await response.WriteAsync($"event: {e.Name}\ndata: {JsonSerializer.Serialize(e.Data, Json.Options)}\n\n", stop.Token);
            await response.Body.FlushAsync(stop.Token);
        }
    }).ExcludeFromDescription();
}
