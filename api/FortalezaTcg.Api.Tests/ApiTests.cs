using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;
using FortalezaTcg.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace FortalezaTcg.Api.Tests;

/// <summary>The API end to end, with in-memory storage and a fake card catalog: never touches the network.</summary>
public sealed class ApiTests : IDisposable
{
    private readonly InMemoryStore store = new();
    private readonly WebApplicationFactory<Program> factory;
    private readonly HttpClient client;

    public ApiTests()
    {
        factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host => host
            .UseSetting("Auth:Users:Tester", AuthService.HashPassword("secreta"))
            .ConfigureTestServices(services =>
        {
            services.AddSingleton<IJsonStore>(store);
            services.AddSingleton<ICardCatalog, FakeCatalog>();
        }));
        client = factory.CreateClient();
    }

    public void Dispose() => factory.Dispose();

    private async Task<TournamentView> SendAsync(HttpMethod method, string path, object? body = null, HttpStatusCode expected = HttpStatusCode.OK)
    {
        using var request = new HttpRequestMessage(method, $"/api/tournament{path}") { Content = body is null ? null : JsonContent.Create(body) };
        using var response = await client.SendAsync(request);
        Assert.Equal(expected, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<TournamentView>(Json.Options))!;
    }

    private async Task<TournamentView> RegisterAsync(params string[] names)
    {
        TournamentView view = null!;
        foreach (var name in names) view = await SendAsync(HttpMethod.Post, "/players", new { name });
        return view;
    }

    [Fact]
    public async Task Tournament_from_registration_to_second_round()
    {
        var view = await RegisterAsync("Zoe", "Álvaro", "Beni");
        Assert.Equal(["Álvaro", "Beni", "Zoe"], view.Tournament.Players.Select(p => p.Name));

        view = await SendAsync(HttpMethod.Post, $"/start?version={view.Tournament.FechaGuardado}");
        var match = view.Tournament.Rounds[0].Matches.Single(m => m.PlayerId2 is not null);
        view = await SendAsync(HttpMethod.Put, $"/rounds/1/results?version={view.Tournament.FechaGuardado}",
            new[] { new ResultInput(match.PlayerId1, match.PlayerId2, 2, 1) });
        Assert.Equal(RoundStatus.Finished, view.Tournament.Rounds[0].Status);
        Assert.Equal([3, 3, 0], view.StandingsByRound[1].Select(p => p.PlayerPoints));

        view = await SendAsync(HttpMethod.Post, $"/rounds?version={view.Tournament.FechaGuardado}");
        Assert.Equal(2, view.PairingsByRound.Count);

        // Editing round 1 again drops round 2.
        view = await SendAsync(HttpMethod.Post, $"/rounds/1/rollback?version={view.Tournament.FechaGuardado}");
        Assert.Single(view.Tournament.Rounds);
        Assert.Equal(RoundStatus.Started, view.Tournament.Rounds[0].Status);
    }

    [Fact]
    public async Task Outdated_change_is_rejected_with_the_latest_state()
    {
        var old = await RegisterAsync("A", "B");
        var latest = await RegisterAsync("C");
        var conflict = await SendAsync(HttpMethod.Post, $"/start?version={old.Tournament.FechaGuardado}", expected: HttpStatusCode.Conflict);
        Assert.Equal(latest.Tournament.FechaGuardado, conflict.Tournament.FechaGuardado);
        Assert.Equal(TournamentStatus.Registration, conflict.Tournament.Status);
    }

    [Fact]
    public async Task Simultaneous_registrations_are_all_kept()
    {
        await Task.WhenAll(Enumerable.Range(0, 20).Select(i => RegisterAsync($"Jugador {i}")));
        Assert.Equal(20, (await SendAsync(HttpMethod.Get, "")).Tournament.Players.Count);
    }

    [Fact]
    public async Task Impossible_score_leaves_the_match_pending()
    {
        var view = await RegisterAsync("A", "B");
        view = await SendAsync(HttpMethod.Post, $"/start?version={view.Tournament.FechaGuardado}");
        var match = view.Tournament.Rounds[0].Matches[0];
        view = await SendAsync(HttpMethod.Put, $"/rounds/1/results?version={view.Tournament.FechaGuardado}",
            new[] { new ResultInput(match.PlayerId1, match.PlayerId2, 2, 2) });
        Assert.Equal(RoundStatus.Started, view.Tournament.Rounds[0].Status);
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("[1]")]
    [InlineData("""{"players":[{"id":"a"}],"rounds":[],"status":"registration"}""")]
    [InlineData("""{"players":[],"rounds":[],"status":"otro"}""")]
    public async Task Invalid_import_is_rejected_and_changes_nothing(string file)
    {
        await RegisterAsync("A");
        await SendAsync(HttpMethod.Post, "/import", JsonSerializer.Deserialize<JsonElement>(file), HttpStatusCode.BadRequest);
        Assert.Single((await SendAsync(HttpMethod.Get, "")).Tournament.Players);
    }

    [Fact]
    public async Task Unreadable_stored_tournament_is_never_overwritten()
    {
        const string broken = """{"players":[{"id":"a"}],"rounds":[],"status":"registration"}""";
        await store.PutAsync("torneo", broken);
        await SendAsync(HttpMethod.Post, "/players", new { name = "A" }, HttpStatusCode.ServiceUnavailable);
        Assert.Equal(broken, (await store.GetAsync("torneo")).GetString());
    }

    [Fact]
    public async Task Events_send_the_current_state_and_then_changes()
    {
        using var stream = new StreamReader(await client.GetStreamAsync("/api/events"));
        Assert.Equal("event: tournament", await NextEventAsync());
        Assert.Equal("event: clock", await NextEventAsync());
        await client.PostAsync("/api/clock/start", null);
        Assert.Equal("event: clock", await NextEventAsync());

        async Task<string> NextEventAsync()
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
            while (true)
                if (await stream.ReadLineAsync(timeout.Token) is { } line && line.StartsWith("event:")) return line;
        }
    }

    private Task<HttpResponseMessage> SetPointsAsync(string? token, string date, string name, decimal? points) =>
        SetPointsAsync(token, date, new PointsInput(name, points));

    private async Task<HttpResponseMessage> SetPointsAsync(string? token, string date, params PointsInput[] entries)
    {
        using var request = new HttpRequestMessage(HttpMethod.Put, "/api/results") { Content = JsonContent.Create(new { date, entries }) };
        if (token is not null) request.Headers.Authorization = new("Bearer", token);
        return await client.SendAsync(request);
    }

    private async Task<string> LoginAsync()
    {
        var response = await client.PostAsJsonAsync("/api/login", new { user = "tester", password = "secreta" });
        return (await response.Content.ReadFromJsonAsync<Session>(Json.Options))!.Token;
    }

    [Fact]
    public async Task Results_are_public_but_only_users_change_them()
    {
        var december = (await client.GetFromJsonAsync<ResultsView>("/api/results", Json.Options))!.Months.Single(m => m.Month == "2026-12");
        Assert.Equal(["FRANK", "RODRIGO UÑUCO", "PERRUS"], december.Rows.Take(3).Select(r => r.Name));
        Assert.Equal([20, 1.5m, 1, null, 1.5m], december.Rows[0].Points);
        Assert.Equal(24, december.Rows[0].Total);

        var token = await LoginAsync();
        var otherUser = Convert.ToHexString("Admin"u8) + token[token.IndexOf('.')..];
        foreach (var bad in new[] { null, "x", "a.b.c", token + "0", otherUser })
            Assert.Equal(HttpStatusCode.Unauthorized, (await SetPointsAsync(bad, "2027-01-02", "Frank", 1)).StatusCode);
        var wrong = await client.PostAsJsonAsync("/api/login", new { user = "tester", password = "otra" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await store.GetAsync("resultados")).ValueKind);

        var saved = await SetPointsAsync(token, "2027-01-02", " álvaro ", 2.5m);
        var view = (await saved.Content.ReadFromJsonAsync<ResultsView>(Json.Options))!;
        Assert.Equal(["2027-01", "2026-12"], view.Months.Select(m => m.Month));
        Assert.Equal("ALVARO", view.Months[0].Rows.Single().Name);
        // December is still there once the results come from the store.
        Assert.Equal(30, (await client.GetFromJsonAsync<ResultsView>("/api/results", Json.Options))!.Months[1].Rows.Count);
    }

    [Fact]
    public async Task Several_players_are_saved_together_or_not_at_all()
    {
        var token = await LoginAsync();
        var rejected = await SetPointsAsync(token, "2027-01-02", new PointsInput("Uno", 3), new("Dos", -1));
        Assert.Equal(HttpStatusCode.BadRequest, rejected.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await SetPointsAsync(token, "2027-01-02")).StatusCode);
        Assert.Equal(JsonValueKind.Null, (await store.GetAsync("resultados")).ValueKind);

        var saved = await SetPointsAsync(token, "2027-01-02", new PointsInput("Uno", 3), new("Dos", 4.5m));
        var month = (await saved.Content.ReadFromJsonAsync<ResultsView>(Json.Options))!.Months[0];
        Assert.Equal([("DOS", 4.5m), ("UNO", 3m)], month.Rows.Select(r => (r.Name, r.Total)));
    }

    [Fact]
    public async Task Points_can_be_replaced_and_removed()
    {
        var token = await LoginAsync();
        await SetPointsAsync(token, "2027-01-02", "Nuevo", 3);
        await SetPointsAsync(token, "2027-01-02", "NUEVO", 1);
        var view = (await client.GetFromJsonAsync<ResultsView>("/api/results", Json.Options))!;
        Assert.Equal(1, view.Months[0].Rows.Single().Total);
        Assert.Equal(HttpStatusCode.BadRequest, (await SetPointsAsync(token, "2027-01-03", "Nuevo", null)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await SetPointsAsync(token, "2027-01-02", "Nuevo", -1)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await SetPointsAsync(token, "2027-01-02", "  ", 1)).StatusCode);
        // The last points of a player take the player, and the then empty month, with them.
        Assert.Equal(HttpStatusCode.OK, (await SetPointsAsync(token, "2027-01-02", "Nuevo", null)).StatusCode);
        view = (await client.GetFromJsonAsync<ResultsView>("/api/results", Json.Options))!;
        Assert.Equal("2026-12", view.Months.Single().Month);
    }

    private async Task<JsonElement> DrawAsync(string game, string pool, string? exclude = null, string session = "s")
    {
        var response = await client.PostAsJsonAsync("/api/dinamicas/draw", new { session, game, pool, exclude });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    [Fact]
    public async Task List_cards_do_not_repeat_until_all_have_come_out()
    {
        for (var pass = 0; pass < 2; pass++)
        {
            var names = new HashSet<string>();
            foreach (var _ in FakeCatalog.Cards) Assert.True(names.Add((await DrawAsync("pinturillo", "list")).GetProperty("name").GetString()!));
        }
    }

    [Fact]
    public async Task Each_game_deals_only_cards_it_can_use()
    {
        for (var i = 0; i < 10; i++)
        {
            Assert.Equal("Efecto", (await DrawAsync("mas-o-menos", "random")).GetProperty("name").GetString());
            Assert.NotEqual("Efecto", (await DrawAsync("zoom", "random", exclude: "Efecto")).GetProperty("name").GetString());
        }
        Assert.Equal(5, (await DrawAsync("zoom", "random")).GetProperty("zones").GetArrayLength());
    }

    [Fact]
    public void Effect_game_hides_the_name_and_gives_the_first_set()
    {
        var card = FakeCatalog.Cards[0];
        Assert.Equal("Invoca un ▇▇▇ (▇▇▇).", CardGames.RedactName(card));
        var clues = CardGames.Clues(card, new Dictionary<string, string> { ["Nuevo"] = "2020-01-01", ["Viejo"] = "2002-03-08" }, new Random(1));
        Assert.Contains(new Clue("Expansión de salida", "Viejo (2002)"), clues);
        Assert.Contains(new Clue("Tipo y atributo", "Dragon · Oscuridad"), clues);
        Assert.Contains(new Clue("ATK / DEF", "ATK 1000 / DEF ?"), clues);
    }

    private sealed class FakeCatalog : ICardCatalog
    {
        public static readonly PoolCard[] Cards =
        [
            new("Efecto", "Invoca un EFECTO (efecto).", "Effect Monster", 1000, -1, null, "Dragon", "DARK", null, ["Nuevo", "Viejo", "Sin fecha"], [1, 2]),
            new("Interrogante", "Texto", "Effect Monster", -1, 0, null, "Fiend", "LIGHT", null, [], [3]),
            new("Mágica", "Texto", "Spell Card", null, null, null, "Quick-Play", null, null, [], [4]),
        ];

        public Task<IReadOnlyList<PoolCard>> GetByNamesAsync(IEnumerable<string> names) => Task.FromResult<IReadOnlyList<PoolCard>>(Cards);
        public Task<IReadOnlyList<PoolCard>> GetRandomAsync(int count) => Task.FromResult<IReadOnlyList<PoolCard>>(Cards);
        public Task<IReadOnlyDictionary<string, string>> GetSetDatesAsync() =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());
    }
}
