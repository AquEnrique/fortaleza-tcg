using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Services;

namespace FortalezaTcg.Api.Endpoints;

public static class OtherEndpoints
{
    private sealed record GenesysSearchRequest(GenesysFilters Filters, int Limit = 300);
    private sealed record RevealRequest(string? Code);

    public static void MapClock(this IEndpointRouteBuilder api)
    {
        api.MapGet("/clock", (ClockService service) => service.GetAsync());
        api.MapPost("/clock/start", (ClockService service) => service.StartAsync());
        api.MapPost("/clock/stop", (ClockService service) => service.StopAsync());
    }

    public static void MapGenesys(this IEndpointRouteBuilder api)
    {
        api.MapGet("/genesys", (GenesysService service) => service.Info);
        api.MapPost("/genesys/search", (GenesysSearchRequest body, GenesysService service) =>
            service.Search(body.Filters ?? new GenesysFilters(), body.Limit));
    }

    public static void MapDinamicas(this IEndpointRouteBuilder api) =>
        api.MapPost("/dinamicas/draw", (DrawRequest body, DinamicasService service) => service.DrawAsync(body));

    public static void MapAmigoSecreto(this IEndpointRouteBuilder api)
    {
        api.MapGet("/amigo-secreto/participantes", (AmigoSecretoService service) => service.GetParticipantsAsync());
        api.MapPost("/amigo-secreto/revelar", (RevealRequest body, AmigoSecretoService service) => service.RevealAsync(body.Code));
    }
}
