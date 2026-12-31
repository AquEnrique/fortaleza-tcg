using System.Threading.RateLimiting;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;
using Microsoft.AspNetCore.RateLimiting;

namespace FortalezaTcg.Api.Endpoints;

public static class ResultsEndpoints
{
    private const string LoginLimit = "login";

    private sealed record LoginRequest(string? User, string? Password);

    private sealed record SetPointsRequest(DateOnly Date, PointsInput[] Entries);

    /// <summary>Slows down password guessing. Shared by everyone: behind the hosting's proxy there is no
    /// trustworthy client address to count by.</summary>
    public static void AddLoginLimit(this IServiceCollection services) => services.AddRateLimiter(options =>
    {
        options.AddFixedWindowLimiter(LoginLimit, limit =>
        {
            limit.PermitLimit = 20;
            limit.Window = TimeSpan.FromMinutes(1);
        });
        options.OnRejected = async (context, cancel) =>
        {
            context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            await context.HttpContext.Response.WriteAsJsonAsync(
                new ApiError("Demasiados intentos. Espera un minuto."), Json.Options, cancel);
        };
    });

    public static void MapResults(this IEndpointRouteBuilder api)
    {
        api.MapPost("/login", (LoginRequest body, AuthService auth) => auth.Login(body.User, body.Password))
            .RequireRateLimiting(LoginLimit);

        api.MapGet("/results", (ResultsService service) => service.GetAsync());
        api.MapPut("/results", (SetPointsRequest body, ResultsService service) =>
                service.SetPointsAsync(body.Date, body.Entries))
            .AddEndpointFilter((context, next) =>
            {
                var http = context.HttpContext;
                http.RequestServices.GetRequiredService<AuthService>().Require(http.Request.Headers.Authorization);
                return next(context);
            });
    }
}
