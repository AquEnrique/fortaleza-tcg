namespace FortalezaTcg.Api.Domain;

public static class Standings
{
    /// <summary>A bad opponent never drags the OGW% tiebreak below this.</summary>
    private const double MinOpponentGameWin = 0.33;

    private sealed class Stats
    {
        public int Points;
        public int GamesWon;
        public int GamesPlayed;
        public readonly List<string> OpponentIds = [];
        public double GameWinPercentage => GamesPlayed > 0 ? (double)GamesWon / GamesPlayed : 0;
    }

    /// <summary>Recommended number of Swiss rounds: ceil(log2(n)).</summary>
    public static int RecommendedRounds(int playerCount)
    {
        var rounds = 0;
        while (1 << rounds < playerCount) rounds++;
        return rounds;
    }

    public static TournamentView BuildView(Tournament tournament) => new(
        tournament,
        RecommendedRounds(tournament.Players.Count),
        Enumerable.Range(0, tournament.Rounds.Count + 1)
            .Select(n => Calculate(tournament.Players, tournament.Rounds.Take(n).ToList()))
            .ToList(),
        Enumerable.Range(0, tournament.Rounds.Count).Select(i => Pairings(tournament, i)).ToList());

    /// <summary>Order: points, opponents' total points, game win %, opponents' game win %.</summary>
    public static IReadOnlyList<StandingsPlayer> Calculate(IReadOnlyList<Player> players, IReadOnlyList<Round> rounds)
    {
        var names = players.ToDictionary(p => p.Id, p => p.Name);
        var stats = players.ToDictionary(p => p.Id, _ => new Stats());

        foreach (var round in rounds)
        foreach (var match in round.Matches)
        {
            if (match.PlayerId2 is null)
            {
                if (round.Status == RoundStatus.Finished && stats.TryGetValue(match.PlayerId1, out var bye)) bye.Points += 3;
                continue;
            }
            if (!stats.TryGetValue(match.PlayerId1, out var p1) || !stats.TryGetValue(match.PlayerId2, out var p2)) continue;

            p1.OpponentIds.Add(match.PlayerId2);
            p2.OpponentIds.Add(match.PlayerId1);
            p1.GamesWon += match.WonGamesPlayer1;
            p2.GamesWon += match.WonGamesPlayer2;
            p1.GamesPlayed += match.WonGamesPlayer1 + match.WonGamesPlayer2;
            p2.GamesPlayed += match.WonGamesPlayer1 + match.WonGamesPlayer2;

            if (match.WonGamesPlayer1 == 2) p1.Points += 3;
            else if (match.WonGamesPlayer2 == 2) p2.Points += 3;
        }

        return players
            .Select(p =>
            {
                var own = stats[p.Id];
                return new StandingsPlayer(
                    p.Id,
                    p.Name,
                    own.Points,
                    own.OpponentIds.Sum(id => stats[id].Points),
                    own.OpponentIds.Count > 0
                        ? own.OpponentIds.Sum(id => Math.Max(stats[id].GameWinPercentage, MinOpponentGameWin)) / own.OpponentIds.Count
                        : 0,
                    own.GameWinPercentage,
                    rounds.Select(round => ResultFor(p.Id, round, names)).ToList(),
                    own.OpponentIds);
            })
            .OrderByDescending(p => p.PlayerPoints)
            .ThenByDescending(p => p.OpponentTotalPoints)
            .ThenByDescending(p => p.GameWinPercentage)
            .ThenByDescending(p => p.OpponentGameWinPercentage)
            .ToList();
    }

    private static RoundResult? ResultFor(string playerId, Round round, Dictionary<string, string> names)
    {
        var match = round.Matches.FirstOrDefault(m => m.PlayerId1 == playerId || m.PlayerId2 == playerId);
        if (match is null) return null;
        if (match.PlayerId2 is null) return new RoundResult("BYE", match.WonGamesPlayer1, match.WonGamesPlayer2, true);

        var isPlayer1 = match.PlayerId1 == playerId;
        return new RoundResult(
            names.GetValueOrDefault(isPlayer1 ? match.PlayerId2 : match.PlayerId1, "Unknown"),
            isPlayer1 ? match.WonGamesPlayer1 : match.WonGamesPlayer2,
            isPlayer1 ? match.WonGamesPlayer2 : match.WonGamesPlayer1,
            false);
    }

    /// <summary>Pairings of one round with names resolved, flagging the ones that already met before.</summary>
    private static IReadOnlyList<DisplayPairing> Pairings(Tournament tournament, int roundIndex)
    {
        if (tournament.Status == TournamentStatus.Registration) return [];

        var players = tournament.Players.ToDictionary(p => p.Id);
        var played = tournament.Rounds.Take(roundIndex)
            .SelectMany(round => round.Matches)
            .Where(m => m.PlayerId2 is not null)
            .SelectMany(m => new[] { (m.PlayerId1, m.PlayerId2!), (m.PlayerId2!, m.PlayerId1) })
            .ToHashSet();

        return tournament.Rounds[roundIndex].Matches
            .Where(m => players.ContainsKey(m.PlayerId1))
            .Select(m => new DisplayPairing(
                players[m.PlayerId1],
                m.PlayerId2 is not null && players.TryGetValue(m.PlayerId2, out var p2) ? p2 : new Player("bye", "BYE"),
                new GameScore(m.WonGamesPlayer1.ToString(), m.WonGamesPlayer2.ToString()),
                m.IsSubmitted,
                m.PlayerId2 is not null && played.Contains((m.PlayerId1, m.PlayerId2))))
            .ToList();
    }
}
