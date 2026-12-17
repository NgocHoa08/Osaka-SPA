using System.Collections.Concurrent;
using System.Threading.Channels;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Services;

/// <summary>
/// In-memory pub/sub hub that pushes incoming customer bookings & consultations
/// to connected admin SSE streams in real time, respecting branch scope.
/// </summary>
public class OrderNotificationHub
{
    private sealed record Subscriber(string? BranchId, Channel<OrderStreamEvent> Channel);

    private readonly ConcurrentDictionary<Guid, Subscriber> _subscribers = new();

    public (Guid Id, ChannelReader<OrderStreamEvent> Reader) Subscribe(string? branchId)
    {
        var id = Guid.NewGuid();
        var channel = Channel.CreateBounded<OrderStreamEvent>(new BoundedChannelOptions(64)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false,
        });
        _subscribers[id] = new Subscriber(branchId, channel);
        return (id, channel.Reader);
    }

    public void Unsubscribe(Guid id)
    {
        if (_subscribers.TryRemove(id, out var sub))
        {
            sub.Channel.Writer.TryComplete();
        }
    }

    public void Publish(OrderStreamEvent evt)
    {
        foreach (var (_, sub) in _subscribers)
        {
            // SuperAdmin (sub.BranchId == null) receives everything.
            // BranchAdmin receives events matching their branch OR global consultations (evt.BranchId == null).
            if (sub.BranchId is null || evt.BranchId is null || string.Equals(sub.BranchId, evt.BranchId, StringComparison.OrdinalIgnoreCase))
            {
                sub.Channel.Writer.TryWrite(evt);
            }
        }
    }
}
