using FortalezaTcg.Api.Services;

namespace FortalezaTcg.Api.Endpoints;

public static class OtherEndpoints
{
    public static void MapClock(this IEndpointRouteBuilder api)
    {
        api.MapGet("/clock", (ClockService service) => service.GetAsync());
        api.MapPost("/clock/start", (ClockService service) => service.StartAsync());
        api.MapPost("/clock/stop", (ClockService service) => service.StopAsync());
    }

    public static void MapDinamicas(this IEndpointRouteBuilder api) =>
        api.MapPost("/dinamicas/draw", (DrawRequest body, DinamicasService service) => service.DrawAsync(body));
}
