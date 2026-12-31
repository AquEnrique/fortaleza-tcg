using System.Collections.Concurrent;
using System.Threading.Channels;

namespace FortalezaTcg.Api.Infrastructure;

public sealed record ServerEvent(string Name, object Data);

/// <summary>Fans state changes out to every connected client (see EventEndpoints).</summary>
public sealed class EventHub
{
    private readonly ConcurrentDictionary<Subscription, byte> subscriptions = new();

    public Subscription Subscribe()
    {
        var subscription = new Subscription(this);
        subscriptions.TryAdd(subscription, 0);
        return subscription;
    }

    public void Publish(string name, object data)
    {
        foreach (var subscription in subscriptions.Keys) subscription.Channel.Writer.TryWrite(new ServerEvent(name, data));
    }

    public sealed class Subscription(EventHub hub) : IDisposable
    {
        // Events carry the full state, so a client too slow to keep up can lose the oldest ones.
        internal Channel<ServerEvent> Channel { get; } = System.Threading.Channels.Channel.CreateBounded<ServerEvent>(
            new BoundedChannelOptions(16) { FullMode = BoundedChannelFullMode.DropOldest });

        public ChannelReader<ServerEvent> Events => Channel.Reader;

        public void Dispose() => hub.subscriptions.TryRemove(this, out _);
    }
}
