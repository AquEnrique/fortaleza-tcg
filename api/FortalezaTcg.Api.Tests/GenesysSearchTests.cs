using FortalezaTcg.Api.Domain;

namespace FortalezaTcg.Api.Tests;

public class GenesysSearchTests
{
    private static IndexedCard Card(string name, CardKind kind, int points, int? atk = null, string? property = null, string? archetype = null, bool tuner = false) =>
        GenesysSearch.Index(
            kind == CardKind.Monster
                ? new GenesysCard(0, name, points, kind, "", "texto", MonsterClass.Effect, "Dragon", "WIND", 4, atk, null, tuner, false, [], null, archetype, null)
                : new GenesysCard(0, name, points, kind, "", "texto", null, null, null, null, null, null, false, false, null, property, archetype, null));

    private static readonly IndexedCard[] Cards =
    [
        Card("Snake-Eye Ash", CardKind.Monster, 100, 800, archetype: "Snake-Eye"),
        Card("Ánima", CardKind.Monster, 1, null, tuner: true),
        Card("Pot of Greed", CardKind.Spell, 50, property: "Normal"),
        Card("Solemn Judgment", CardKind.Trap, 50, property: "Counter"),
    ];

    private static string[] Search(GenesysFilters filters) =>
        GenesysSearch.Search(Cards, filters, 100).Groups.SelectMany(g => g.Cards).Select(c => c.Name).ToArray();

    [Fact]
    public void Query_ignores_accents_punctuation_and_word_order()
    {
        Assert.Equal(["Snake-Eye Ash"], Search(new() { Query = "ash snake eye" }));
        Assert.Equal(["Ánima"], Search(new() { Query = "anima" }));
    }

    [Fact]
    public void Monster_criteria_exclude_spells_and_unknown_stats()
    {
        Assert.Equal(["Ánima"], Search(new() { Tuner = TriState.Yes }));
        Assert.Equal(["Snake-Eye Ash"], Search(new() { AtkMin = 0 }));
    }

    [Fact]
    public void Property_criteria_exclude_the_other_kinds() =>
        Assert.Equal(["Solemn Judgment"], Search(new() { TrapProperties = ["Counter"] }));

    [Fact]
    public void Groups_by_points_with_the_limit_applied()
    {
        var results = GenesysSearch.Search(Cards, new GenesysFilters(), 3);
        Assert.Equal((4, 3), (results.MatchCount, results.ShownCount));
        Assert.Equal(["100 puntos", "50 puntos"], results.Groups.Select(g => g.Label));
    }
}
