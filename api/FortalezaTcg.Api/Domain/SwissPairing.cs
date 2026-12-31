namespace FortalezaTcg.Api.Domain;

/// <summary>
/// Swiss pairing for the next round: pairs players with similar records, never repeats a matchup unless
/// there's no alternative, and spreads byes out (never two in a row for the same player).
/// </summary>
public static class SwissPairing
{
    /// <summary>The search is exponential when no rematch-free pairing exists, so it has to give up at some point.</summary>
    private const int MaxSearchSteps = 200_000;

    public static IReadOnlyList<Match> Pair(IReadOnlyList<Player> players, IReadOnlyList<Round> rounds, Random random)
    {
        var points = players.ToDictionary(p => p.Id, _ => 0);
        var byeRounds = players.ToDictionary(p => p.Id, _ => new HashSet<int>());
        var played = new HashSet<(string, string)>();

        for (var i = 0; i < rounds.Count; i++)
        foreach (var match in rounds[i].Matches)
        {
            if (match.PlayerId2 is null)
            {
                if (byeRounds.TryGetValue(match.PlayerId1, out var byes)) byes.Add(i);
                if (rounds[i].Status == RoundStatus.Finished) AddWin(match.PlayerId1);
                continue;
            }
            played.Add((match.PlayerId1, match.PlayerId2));
            played.Add((match.PlayerId2, match.PlayerId1));
            if (match.WonGamesPlayer1 == 2) AddWin(match.PlayerId1);
            else if (match.WonGamesPlayer2 == 2) AddWin(match.PlayerId2);
        }

        // Shuffle first: the sort is stable, so ties (all of round 1) end up in random order.
        var shuffled = players.Select(p => p.Id).ToArray();
        random.Shuffle(shuffled);
        var pool = shuffled.OrderByDescending(id => points[id]).ToList();

        var matches = new List<Match>();
        if (pool.Count % 2 != 0)
        {
            // Lowest-ranked player without a bye so far; failing that, anyone who didn't just have one.
            var byeIndex = pool.FindLastIndex(id => byeRounds[id].Count == 0);
            if (byeIndex == -1) byeIndex = pool.FindLastIndex(id => !byeRounds[id].Contains(rounds.Count - 1));
            if (byeIndex == -1) byeIndex = pool.Count - 1;
            matches.Add(Match.Bye(pool[byeIndex]));
            pool.RemoveAt(byeIndex);
        }

        var steps = 0;
        matches.AddRange(PairWithoutRematches(pool, played, ref steps) ?? PairMinimizingRematches(pool, played));
        return matches;

        void AddWin(string id)
        {
            if (points.ContainsKey(id)) points[id] += 3;
        }
    }

    /// <summary>Backtracking over the ranked pool, trying the closest-ranked opponents first.</summary>
    private static List<Match>? PairWithoutRematches(List<string> pool, HashSet<(string, string)> played, ref int steps)
    {
        if (pool.Count == 0) return [];
        for (var i = 1; i < pool.Count; i++)
        {
            if (played.Contains((pool[0], pool[i]))) continue;
            if (++steps > MaxSearchSteps) return null;
            var rest = pool.Where((_, index) => index != 0 && index != i).ToList();
            var result = PairWithoutRematches(rest, played, ref steps);
            if (result is null) continue;
            result.Insert(0, Match.Pending(pool[0], pool[i]));
            return result;
        }
        return null;
    }

    private static List<Match> PairMinimizingRematches(List<string> pool, HashSet<(string, string)> played)
    {
        var matches = new List<Match>();
        var remaining = pool.ToList();
        while (remaining.Count > 1)
        {
            var first = remaining[0];
            remaining.RemoveAt(0);
            var index = Math.Max(0, remaining.FindIndex(id => !played.Contains((first, id))));
            matches.Add(Match.Pending(first, remaining[index]));
            remaining.RemoveAt(index);
        }
        return matches;
    }
}
