using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;

namespace FortalezaTcg.Api.Endpoints;

/// <param name="Error">Message that can be shown to the user.</param>
public sealed record ApiError(string Error);

public static class ErrorHandling
{
    /// <summary>Turns the exceptions services throw into JSON responses: { error } or, on conflict, the latest state.</summary>
    public static void UseJsonErrors(this WebApplication app) => app.Use(async (context, next) =>
    {
        try
        {
            await next();
        }
        catch (Exception error) when (!context.Response.HasStarted && !context.RequestAborted.IsCancellationRequested)
        {
            var (status, body) = error switch
            {
                ConflictException conflict => (StatusCodes.Status409Conflict, (object)conflict.Latest),
                DomainException => (StatusCodes.Status400BadRequest, new ApiError(error.Message)),
                UnauthorizedAccessException => (StatusCodes.Status401Unauthorized, new ApiError(error.Message)),
                BadHttpRequestException bad => (bad.StatusCode, new ApiError("Solicitud no válida.")),
                // Firebase or YGOPRODeck is down, slow or sent something unreadable.
                HttpRequestException or TaskCanceledException or JsonException =>
                    (StatusCodes.Status503ServiceUnavailable, new ApiError("El servicio no está disponible. Intenta de nuevo.")),
                _ => (StatusCodes.Status500InternalServerError, new ApiError("Error interno.")),
            };
            if (status >= 500) app.Logger.LogError(error, "{Method} {Path} failed", context.Request.Method, context.Request.Path);
            context.Response.StatusCode = status;
            await context.Response.WriteAsJsonAsync(body, body.GetType(), Json.Options);
        }
    });
}
