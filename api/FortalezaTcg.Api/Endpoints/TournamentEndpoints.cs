using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;

namespace FortalezaTcg.Api.Endpoints;

public static class TournamentEndpoints
{
    private sealed record AddPlayerRequest(string? Name);

    /// <summary>Every change returns the resulting TournamentView. Those taking `version` answer 409 with the
    /// latest view when the client was working on an outdated one.</summary>
    public static void MapTournament(this IEndpointRouteBuilder api)
    {
        var group = api.MapGroup("/tournament").WithMetadata(
            new ProducesResponseTypeMetadata(StatusCodes.Status409Conflict, typeof(TournamentView), ["application/json"]));

        group.MapGet("", (TournamentService service) => service.GetAsync());

        group.MapPost("/players", (AddPlayerRequest body, TournamentService service) =>
            service.ApplyToLatestAsync(t => TournamentCommands.AddPlayer(t, body.Name)));
        group.MapDelete("/players/{id}", (string id, TournamentService service) =>
            service.ApplyToLatestAsync(t => TournamentCommands.RemovePlayer(t, id)));

        group.MapPost("/start", (string? version, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.Start(t, Random.Shared)));
        group.MapPost("/start-manual", (string? version, PairingInput[] pairings, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.StartManual(t, pairings)));
        group.MapPost("/reset", (string? version, TournamentService service) =>
            service.ApplyAsync(version, TournamentCommands.Reset));
        group.MapPost("/import", (string? version, JsonElement file, TournamentService service) =>
        {
            var imported = ParseImport(file);
            return service.ApplyAsync(version, _ => imported);
        });

        group.MapPost("/rounds", (string? version, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.NextRound(t, Random.Shared)));
        // Round numbers start at 1, as shown to the user.
        group.MapPut("/rounds/{number:int}/results", (int number, string? version, ResultInput[] results, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.SubmitResults(t, number - 1, results)));
        group.MapPut("/rounds/{number:int}/pairings", (int number, string? version, PairingInput[] pairings, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.UpdatePairings(t, number - 1, pairings)));
        group.MapPost("/rounds/{number:int}/rollback", (int number, string? version, TournamentService service) =>
            service.ApplyAsync(version, t => TournamentCommands.Rollback(t, number - 1)));
    }

    private static Tournament ParseImport(JsonElement file)
    {
        const string invalid = "El archivo no es un torneo válido.";
        try
        {
            return TournamentCommands.Parse(file, Json.Options) ?? throw new DomainException(invalid);
        }
        catch (JsonException)
        {
            throw new DomainException(invalid);
        }
    }
}
