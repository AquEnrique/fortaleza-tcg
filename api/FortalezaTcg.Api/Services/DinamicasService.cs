using System.Collections.Concurrent;
using FortalezaTcg.Api.Domain;
using FortalezaTcg.Api.Infrastructure;
using Microsoft.Extensions.Caching.Memory;

namespace FortalezaTcg.Api.Services;

/// <summary>List: the curated Dinámicas list. Random: any card in the game.</summary>
public enum PoolMode { List, Random }

/// <param name="Session">Identifies a browser tab, which never sees a list card twice until all have come out.</param>
/// <param name="Exclude">Name of a card that must not come out (the one already on screen).</param>
public sealed record DrawRequest(string? Session, string? Game, PoolMode Pool, string? Exclude);

/// <param name="ImageId">One of the card's artworks, picked at random.</param>
/// <param name="Zones">Zoom only.</param>
/// <param name="Text">Adivina el efecto only: the card text with its name blanked out.</param>
/// <param name="Clues">Adivina el efecto only.</param>
public sealed record DealtCard(
    string Name, long ImageId, int? Atk, IReadOnlyList<Zone>? Zones, string? Text, IReadOnlyList<Clue>? Clues);

/// <summary>Deals cards for the Dinámicas games.</summary>
public sealed class DinamicasService(ICardCatalog catalog, ILogger<DinamicasService> logger) : IDisposable
{
    private const int MaxSessionLength = 64;
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromHours(6);

    private readonly AsyncCache<IReadOnlyList<PoolCard>> list = new(() => catalog.GetByNamesAsync(DinamicasCardList.Names), TimeSpan.FromDays(1));
    private readonly AsyncCache<IReadOnlyDictionary<string, string>> setDates = new(catalog.GetSetDatesAsync, TimeSpan.FromDays(1));
    private readonly MemoryCache decks = new(new MemoryCacheOptions { SizeLimit = 10_000 });
    private readonly ConcurrentDictionary<string, RandomPile> piles = new();

    public async Task<DealtCard> DrawAsync(DrawRequest request)
    {
        var accepts = CardGames.Accepts(request.Game);
        if (request.Session is not { Length: > 0 and <= MaxSessionLength }) throw new DomainException("Sesión no válida.");

        PoolCard card;
        do card = await DrawFromPoolAsync(request, accepts);
        while (card.Name == request.Exclude);

        var isEffectGame = request.Game == CardGames.AdivinaEfecto;
        return new DealtCard(
            card.Name,
            card.ImageIds[Random.Shared.Next(card.ImageIds.Count)],
            card.Atk,
            request.Game == CardGames.Zoom ? CardGames.Zones(Random.Shared) : null,
            isEffectGame ? CardGames.RedactName(card) : null,
            isEffectGame ? CardGames.Clues(card, await SetDatesOrEmptyAsync(), Random.Shared) : null);
    }

    public void Dispose() => decks.Dispose();

    private async Task<PoolCard> DrawFromPoolAsync(DrawRequest request, Func<PoolCard, bool> accepts)
    {
        if (request.Pool == PoolMode.Random)
            return await piles.GetOrAdd(request.Game!, _ => new RandomPile(catalog, accepts)).DrawAsync();

        var cards = await list.GetAsync();
        var deck = decks.GetOrCreate((request.Session, request.Game), entry =>
        {
            entry.SetSlidingExpiration(SessionLifetime).SetSize(1);
            return new Deck(cards.Where(accepts).ToArray());
        })!;
        return deck.Draw();
    }

    /// <summary>The set is only one of three clues: without the dates the game still works.</summary>
    private async Task<IReadOnlyDictionary<string, string>> SetDatesOrEmptyAsync()
    {
        try
        {
            return await setDates.GetAsync();
        }
        catch (Exception error)
        {
            logger.LogWarning(error, "Could not load the set release dates");
            return new Dictionary<string, string>();
        }
    }

    /// <summary>Deals in random order with no repeats until every card has come out.</summary>
    private sealed class Deck(PoolCard[] cards)
    {
        private int remaining;

        public PoolCard Draw()
        {
            lock (cards)
            {
                if (remaining == 0)
                {
                    Random.Shared.Shuffle(cards);
                    remaining = cards.Length;
                }
                return cards[--remaining];
            }
        }
    }

    /// <summary>Random cards fetched in batches ahead of time, so draws are instant. Shared by every session.</summary>
    private sealed class RandomPile(ICardCatalog catalog, Func<PoolCard, bool> accepts)
    {
        private const int BatchSize = 30;
        private const int RefillBelow = 5;
        private const int MaxAttempts = 5;
        private readonly ConcurrentQueue<PoolCard> queue = new();
        private readonly SemaphoreSlim gate = new(1, 1);

        public async Task<PoolCard> DrawAsync()
        {
            for (var attempt = 0; attempt < MaxAttempts; attempt++)
            {
                if (queue.TryDequeue(out var card))
                {
                    // Prefetch without waiting; if it fails, a later draw fetches (and reports) again.
                    if (queue.Count < RefillBelow) _ = RefillAsync().ContinueWith(t => t.Exception, TaskContinuationOptions.OnlyOnFaulted);
                    return card;
                }
                await RefillAsync();
            }
            throw new HttpRequestException("Could not get a random card.");
        }

        private async Task RefillAsync()
        {
            await gate.WaitAsync();
            try
            {
                if (queue.Count >= RefillBelow) return;
                foreach (var card in (await catalog.GetRandomAsync(BatchSize)).Where(accepts)) queue.Enqueue(card);
            }
            finally
            {
                gate.Release();
            }
        }
    }
}
