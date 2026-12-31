namespace FortalezaTcg.Api.Domain;

/// <summary>Spanish names for card properties. Values Konami adds later show up untranslated.</summary>
public static class CardLabels
{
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

    public static string Attribute(string value) => Attributes.GetValueOrDefault(value, value);
    public static string Property(string value) => Properties.GetValueOrDefault(value, value);
}
