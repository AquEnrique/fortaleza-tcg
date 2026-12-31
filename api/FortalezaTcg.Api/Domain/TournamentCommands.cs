using System.Globalization;
using System.Text.Json;

namespace FortalezaTcg.Api.Domain;

/// <summary>Every way the tournament can change. Pure: takes a state, returns the next one.</summary>
public static class TournamentCommands
{
    private const int MaxNameLength = 100;
    private static readonly StringComparer NameOrder = StringComparer.Create(CultureInfo.GetCultureInfo("es"), false);

    public static Tournament AddPlayer(Tournament t, string? name)
    {
        RequireRegistration(t);
        name = name?.Trim();
        if (string.IsNullOrEmpty(name)) throw new DomainException("El nombre no puede estar vacío.");
        if (name.Length > MaxNameLength) throw new DomainException($"El nombre no puede pasar de {MaxNameLength} caracteres.");
        var player = new Player($"player-{Guid.NewGuid():N}", name);
        return t with { Players = t.Players.Append(player).OrderBy(p => p.Name, NameOrder).ToList() };
    }

    public static Tournament RemovePlayer(Tournament t, string id)
    {
        RequireRegistration(t);
        return t with { Players = t.Players.Where(p => p.Id != id).ToList() };
    }

    public static Tournament Start(Tournament t, Random random)
    {
        RequireStartable(t);
        return StartWith(t, SwissPairing.Pair(t.Players, [], random));
    }

    public static Tournament StartManual(Tournament t, IReadOnlyList<PairingInput>? pairings)
    {
        RequireStartable(t);
        return StartWith(t, ToMatches(t, pairings));
    }

    public static Tournament NextRound(Tournament t, Random random)
    {
        RequireRunning(t);
        if (t.Rounds.Count > 0 && t.Rounds[^1].Status != RoundStatus.Finished)
            throw new DomainException("Faltan resultados de la ronda actual.");
        if (t.Rounds.Count >= Standings.RecommendedRounds(t.Players.Count))
            throw new DomainException("El torneo ya tiene todas las rondas recomendadas.");
        return t with { Rounds = [.. t.Rounds, new Round(SwissPairing.Pair(t.Players, t.Rounds, random), RoundStatus.Started)] };
    }

    /// <summary>Records results for a round. Editing a past round drops every round after it.</summary>
    public static Tournament SubmitResults(Tournament t, int roundIndex, IReadOnlyList<ResultInput>? results)
    {
        var round = RoundAt(t, roundIndex);
        var matches = round.Matches.ToList();
        foreach (var result in results ?? [])
        {
            // An impossible score leaves that match pending instead of losing the rest of the round.
            if (!IsValidScore(result.P1Games, result.P2Games)) continue;
            var index = matches.FindIndex(m => m.PlayerId1 == result.P1Id && m.PlayerId2 is not null && m.PlayerId2 == result.P2Id);
            if (index == -1) continue;
            matches[index] = matches[index] with
            {
                WonGamesPlayer1 = result.P1Games,
                WonGamesPlayer2 = result.P2Games,
                IsSubmitted = true,
            };
        }
        var status = matches.All(m => m.IsSubmitted) ? RoundStatus.Finished : round.Status;
        return ReplaceLast(t, roundIndex, new Round(matches, status));
    }

    /// <summary>Replaces a round's pairings, dropping every round after it.</summary>
    public static Tournament UpdatePairings(Tournament t, int roundIndex, IReadOnlyList<PairingInput>? pairings)
    {
        RequireRunning(t);
        RoundAt(t, roundIndex);
        return ReplaceLast(t, roundIndex, new Round(ToMatches(t, pairings), RoundStatus.Started));
    }

    /// <summary>Reopens a round with its results cleared, dropping every round after it.</summary>
    public static Tournament Rollback(Tournament t, int roundIndex)
    {
        var matches = RoundAt(t, roundIndex).Matches
            .Select(m => m.PlayerId2 is null ? m with { IsSubmitted = true } : Match.Pending(m.PlayerId1, m.PlayerId2))
            .ToList();
        return ReplaceLast(t, roundIndex, new Round(matches, RoundStatus.Started));
    }

    /// <summary>Back to registration, keeping the players.</summary>
    public static Tournament Reset(Tournament t) => t with { Rounds = [], Status = TournamentStatus.Registration };

    /// <summary>Reads a tournament from an imported file or from storage; null when it isn't one.</summary>
    /// <exception cref="JsonException">It looks like a tournament but its contents are malformed.</exception>
    public static Tournament? Parse(JsonElement json, JsonSerializerOptions options)
    {
        if (json.ValueKind != JsonValueKind.Object) return null;
        foreach (var key in new[] { "players", "status", "rounds" })
            if (!json.TryGetProperty(key, out var value) || value.ValueKind == JsonValueKind.Null) return null;

        var t = json.Deserialize<Tournament>(options)!;
        if (t.Players.Any(p => p?.Id is null || p.Name is null) || t.Players.DistinctBy(p => p.Id).Count() != t.Players.Count)
            throw new JsonException("Invalid players.");
        // Firebase drops empty arrays, so a round may come back without its matches.
        var rounds = t.Rounds.Select(r => new Round(r?.Matches ?? [], r?.Status ?? RoundStatus.Started)).ToList();
        if (rounds.SelectMany(r => r.Matches).Any(m => m?.PlayerId1 is null)) throw new JsonException("Invalid matches.");
        return t with { Rounds = rounds };
    }

    private static Tournament StartWith(Tournament t, IReadOnlyList<Match> matches) =>
        t with { Status = TournamentStatus.Running, Rounds = [new Round(matches, RoundStatus.Started)] };

    private static Tournament ReplaceLast(Tournament t, int roundIndex, Round round) =>
        t with { Rounds = [.. t.Rounds.Take(roundIndex), round] };

    private static bool IsValidScore(int p1, int p2) => p1 is >= 0 and <= 2 && p2 is >= 0 and <= 2 && p1 + p2 < 4;

    /// <summary>Hand-made pairings must include every player exactly once, with at most one bye.</summary>
    private static List<Match> ToMatches(Tournament t, IReadOnlyList<PairingInput>? pairings)
    {
        pairings ??= [];
        var paired = pairings.SelectMany(p => new[] { p.Player1Id, p.Player2Id }).OfType<string>().ToList();
        if (pairings.Count(p => p.Player2Id is null) > 1 ||
            paired.Count != t.Players.Count ||
            !paired.ToHashSet().SetEquals(t.Players.Select(p => p.Id)))
            throw new DomainException("Cada jugador debe aparecer una sola vez, con un BYE como máximo.");
        return pairings.Select(p => p.Player2Id is null ? Match.Bye(p.Player1Id) : Match.Pending(p.Player1Id, p.Player2Id)).ToList();
    }

    private static Round RoundAt(Tournament t, int index) =>
        index >= 0 && index < t.Rounds.Count ? t.Rounds[index] : throw new DomainException("Esa ronda no existe.");

    private static void RequireRegistration(Tournament t)
    {
        if (t.Status != TournamentStatus.Registration) throw new DomainException("El torneo ya comenzó.");
    }

    private static void RequireStartable(Tournament t)
    {
        RequireRegistration(t);
        if (t.Players.Count < 2) throw new DomainException("Se necesitan al menos 2 jugadores.");
    }

    private static void RequireRunning(Tournament t)
    {
        if (t.Status != TournamentStatus.Running) throw new DomainException("El torneo no está en curso.");
    }
}
