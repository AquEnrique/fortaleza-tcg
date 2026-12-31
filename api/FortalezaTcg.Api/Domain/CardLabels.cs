namespace FortalezaTcg.Api.Domain;

/// <summary>Spanish names for card properties. Values Konami adds later show up untranslated.</summary>
public static class CardLabels
{
    private static readonly Dictionary<CardKind, string> Kinds = new()
    {
        [CardKind.Monster] = "Monstruo", [CardKind.Spell] = "Mágica", [CardKind.Trap] = "Trampa",
    };

    private static readonly Dictionary<MonsterClass, string> MonsterClasses = new()
    {
        [Domain.MonsterClass.Normal] = "Normal", [Domain.MonsterClass.Effect] = "Efecto", [Domain.MonsterClass.Ritual] = "Ritual",
        [Domain.MonsterClass.Fusion] = "Fusión", [Domain.MonsterClass.Synchro] = "Sincronía", [Domain.MonsterClass.Xyz] = "XYZ",
    };

    private static readonly Dictionary<string, string> Attributes = new()
    {
        ["DARK"] = "Oscuridad", ["LIGHT"] = "Luz", ["EARTH"] = "Tierra", ["WATER"] = "Agua",
        ["FIRE"] = "Fuego", ["WIND"] = "Viento", ["DIVINE"] = "Divino",
    };

    private static readonly Dictionary<string, string> Properties = new()
    {
        ["Normal"] = "Normal", ["Quick-Play"] = "Rápida", ["Continuous"] = "Continua", ["Field"] = "Campo",
        ["Equip"] = "Equipo", ["Ritual"] = "Ritual", ["Counter"] = "Contraefecto",
    };

    public static string Kind(CardKind value) => Kinds[value];
    public static string MonsterClass(MonsterClass value) => MonsterClasses[value];
    public static string Attribute(string value) => Attributes.GetValueOrDefault(value, value);
    public static string Property(string value) => Properties.GetValueOrDefault(value, value);
}
