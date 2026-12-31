using FortalezaTcg.Api.Domain;

namespace FortalezaTcg.Api.Tests;

public class SwissPairingTests
{
    private static Tournament Registered(int players) =>
        Tournament.Initial with { Players = Enumerable.Range(1, players).Select(i => new Player($"p{i}", $"Jugador {i}")).ToList() };

    private static Tournament PlayRound(Tournament t, Random random) => TournamentCommands.SubmitResults(
        t,
        t.Rounds.Count - 1,
        t.Rounds[^1].Matches.Where(m => m.PlayerId2 is not null)
            .Select(m => random.Next(2) == 0 ? new ResultInput(m.PlayerId1, m.PlayerId2, 2, random.Next(2)) : new ResultInput(m.PlayerId1, m.PlayerId2, random.Next(2), 2))
            .ToList());

    [Theory]
    [InlineData(4)]
    [InlineData(5)]
    [InlineData(8)]
    [InlineData(13)]
    [InlineData(32)]
    public void Full_tournament_has_no_rematches_and_no_repeated_byes(int players)
    {
        for (var seed = 0; seed < 20; seed++)
        {
            var random = new Random(seed);
            var t = PlayRound(TournamentCommands.Start(Registered(players), random), random);
            while (t.Rounds.Count < Standings.RecommendedRounds(players)) t = PlayRound(TournamentCommands.NextRound(t, random), random);

            foreach (var round in t.Rounds)
            {
                var ids = round.Matches.SelectMany(m => new[] { m.PlayerId1, m.PlayerId2 }).OfType<string>().ToList();
                Assert.Equal(players, ids.Count);
                Assert.Equal(players, ids.Distinct().Count());
            }
            var matches = t.Rounds.SelectMany(r => r.Matches).ToList();
            var byes = matches.Where(m => m.PlayerId2 is null).Select(m => m.PlayerId1).ToList();
            Assert.Equal(byes.Count, byes.Distinct().Count());
            var pairs = matches.Where(m => m.PlayerId2 is not null)
                .Select(m => string.CompareOrdinal(m.PlayerId1, m.PlayerId2) < 0 ? (m.PlayerId1, m.PlayerId2) : (m.PlayerId2!, m.PlayerId1))
                .ToList();
            Assert.Equal(pairs.Count, pairs.Distinct().Count());
        }
    }

    [Fact]
    public void Falls_back_to_a_rematch_quickly_when_nothing_else_is_possible()
    {
        // 20 players in two halves where everyone already played the whole other half and, within an odd
        // group of 11, no perfect matching exists: the exhaustive search would never finish.
        var players = Registered(20).Players;
        var played = from a in players.Take(11) from b in players.Skip(11) select new Match(a.Id, b.Id, 0, 0, true);
        var pairs = SwissPairing.Pair(players, [new Round(played.ToList(), RoundStatus.Finished)], new Random(1));
        Assert.Equal(10, pairs.Count);
    }

    [Theory]
    [InlineData(0, 0)]
    [InlineData(1, 0)]
    [InlineData(2, 1)]
    [InlineData(3, 2)]
    [InlineData(8, 3)]
    [InlineData(9, 4)]
    public void Recommended_rounds(int players, int rounds) => Assert.Equal(rounds, Standings.RecommendedRounds(players));
}
