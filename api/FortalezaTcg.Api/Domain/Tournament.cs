namespace FortalezaTcg.Api.Domain;

public enum TournamentStatus { Registration, Running, Finished }

public enum RoundStatus { Started, Finished }

public sealed record Player(string Id, string Name);

/// <param name="PlayerId2">null means player 1 has a bye.</param>
public sealed record Match(string PlayerId1, string? PlayerId2, int WonGamesPlayer1, int WonGamesPlayer2, bool IsSubmitted = false)
{
    public static Match Bye(string playerId) => new(playerId, null, 2, 0, true);
    public static Match Pending(string playerId1, string playerId2) => new(playerId1, playerId2, 0, 0);
}

public sealed record Round(IReadOnlyList<Match> Matches, RoundStatus Status);

/// <param name="FechaGuardado">UTC timestamp of the last save. Doubles as the version clients send back
/// to prove they're acting on the latest state.</param>
public sealed record Tournament(
    IReadOnlyList<Player> Players,
    IReadOnlyList<Round> Rounds,
    TournamentStatus Status,
    string? FechaGuardado = null)
{
    public static readonly Tournament Initial = new([], [], TournamentStatus.Registration);
}

public sealed record RoundResult(string OpponentName, int Wins, int Losses, bool IsBye);

public sealed record StandingsPlayer(
    string PlayerId,
    string PlayerName,
    int PlayerPoints,
    int OpponentTotalPoints,
    double OpponentGameWinPercentage,
    double GameWinPercentage,
    IReadOnlyList<RoundResult?> RoundResults,
    IReadOnlyList<string> OpponentIds);

public sealed record GameScore(string P1Games, string P2Games);

public sealed record DisplayPairing(Player Player1, Player Player2, GameScore Result, bool IsSubmitted, bool IsRematch);

/// <summary>Everything the UI shows, for every round, so browsing the history needs no extra requests.</summary>
/// <param name="StandingsByRound">Index n = standings after the first n rounds (0 = before round 1).</param>
/// <param name="PairingsByRound">Index n = pairings of round n + 1.</param>
public sealed record TournamentView(
    Tournament Tournament,
    int RecommendedRounds,
    IReadOnlyList<IReadOnlyList<StandingsPlayer>> StandingsByRound,
    IReadOnlyList<IReadOnlyList<DisplayPairing>> PairingsByRound);

/// <param name="Player2Id">null for a bye.</param>
public sealed record PairingInput(string Player1Id, string? Player2Id);

public sealed record ResultInput(string P1Id, string? P2Id, int P1Games, int P2Games);

/// <summary>The request can't be applied; the message is shown to the user.</summary>
public sealed class DomainException(string message) : Exception(message);
