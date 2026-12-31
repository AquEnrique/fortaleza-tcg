namespace FortalezaTcg.Api.Infrastructure;

/// <summary>A value loaded on first use and reloaded once it expires. Failures aren't cached.</summary>
public sealed class AsyncCache<T>(Func<Task<T>> load, TimeSpan lifetime) where T : class
{
    private readonly SemaphoreSlim gate = new(1, 1);
    private T? value;
    private DateTime expires;

    public async Task<T> GetAsync()
    {
        await gate.WaitAsync();
        try
        {
            if (value is null || DateTime.UtcNow >= expires)
            {
                value = await load();
                expires = DateTime.UtcNow + lifetime;
            }
            return value;
        }
        finally
        {
            gate.Release();
        }
    }
}
