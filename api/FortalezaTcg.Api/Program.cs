using FortalezaTcg.Api.Endpoints;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;

// `dotnet run -- hash-password <password>` prints the value for Auth:Users.
if (args is ["hash-password", var password])
{
    Console.WriteLine(AuthService.HashPassword(password));
    return;
}

var builder = WebApplication.CreateBuilder(args);

// Most hosting platforms say which port to listen on through PORT.
if (Environment.GetEnvironmentVariable("PORT") is { Length: > 0 } port) builder.WebHost.UseUrls($"http://+:{port}");

builder.Services.ConfigureHttpJsonOptions(options => Json.Configure(options.SerializerOptions));
// Malformed requests go through UseJsonErrors like any other error (by default, only in development).
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
builder.Services.AddOpenApi();
builder.Services.AddResponseCompression(options => options.EnableForHttps = true);
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()));

// Singletons hold on to their HttpClient, so its connections are recycled to follow DNS changes.
HttpClient CreateHttpClient(string baseUrl)
{
    var client = new HttpClient(new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(10) })
    {
        BaseAddress = new Uri(baseUrl.TrimEnd('/') + "/"),
        Timeout = TimeSpan.FromSeconds(15),
    };
    // YGOPRODeck rejects requests without a User-Agent.
    client.DefaultRequestHeaders.UserAgent.ParseAdd("card-games-api/1.0");
    return client;
}

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<IJsonStore>(_ => builder.Configuration["Firebase:BaseUrl"] is { Length: > 0 } url
    ? new FirebaseStore(CreateHttpClient(url), builder.Configuration["Firebase:Secret"])
    : new InMemoryStore());
builder.Services.AddSingleton<ICardCatalog>(_ => new YgoProDeckClient(CreateHttpClient("https://db.ygoprodeck.com/api/v7")));
builder.Services.AddSingleton<EventHub>();
builder.Services.AddSingleton<TournamentService>();
builder.Services.AddSingleton<ClockService>();
builder.Services.AddSingleton<DinamicasService>();
builder.Services.AddSingleton<AuthService>();
builder.Services.AddSingleton<ResultsService>();
builder.Services.AddLoginLimit();

var app = builder.Build();

app.UseCors();
app.UseResponseCompression();
app.UseJsonErrors();
app.UseRateLimiter();

// The deploy pipeline waits for its own version to show up here.
app.MapGet("/health", () => Environment.GetEnvironmentVariable("APP_VERSION") ?? "dev").ExcludeFromDescription();
app.MapOpenApi();
var api = app.MapGroup("/api").WithMetadata(
    new ProducesResponseTypeMetadata(StatusCodes.Status400BadRequest, typeof(ApiError), ["application/json"]),
    new ProducesResponseTypeMetadata(StatusCodes.Status503ServiceUnavailable, typeof(ApiError), ["application/json"]));
api.MapEvents();
api.MapTournament();
api.MapClock();
api.MapDinamicas();
api.MapResults();

app.Run();
