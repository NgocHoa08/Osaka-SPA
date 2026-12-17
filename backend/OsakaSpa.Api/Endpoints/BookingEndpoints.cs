using OsakaSpa.Api.Models;
using OsakaSpa.Api.Services;

namespace OsakaSpa.Api.Endpoints;

public static class BookingEndpoints
{
    public static void MapBookingEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        api.MapGet("/slots", async (
            string branchId,
            string date,
            string? serviceId,
            int? people,
            BookingService service,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(branchId) || !BookingLogic.TryParseIsoDate(date, out _))
                return Results.BadRequest(new { message = "Thiếu hoặc sai định dạng cơ sở / ngày." });

            var res = await service.GetSlotsAsync(branchId, date, serviceId, people ?? 1, ct);
            return res is null
                ? Results.NotFound(new { message = "Không tìm thấy cơ sở." })
                : Results.Ok(res);
        });

        api.MapPost("/bookings", async (CreateBookingRequest req, BookingService service, CancellationToken ct) =>
        {
            var result = await service.CreateBookingAsync(req, ct);
            if (result.Booking is null)
                return Results.BadRequest(result);
            return Results.Created($"/api/bookings/lookup?q={result.Booking.Id}", result);
        });

        api.MapGet("/bookings/lookup", async (string? q, BookingService service, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(q)) return Results.Ok(Array.Empty<BookingDto>());
            var list = await service.LookupAsync(q, ct);
            return Results.Ok(list);
        });

        api.MapPost("/bookings/{id}/cancel", async (string id, BookingService service, CancellationToken ct) =>
        {
            var result = await service.CancelAsync(id, ct);
            return result.Ok ? Results.Ok(result) : Results.BadRequest(result);
        });

        api.MapPost("/consultations", async (CreateConsultationRequest req, BookingService service, CancellationToken ct) =>
        {
            var result = await service.CreateConsultationAsync(req, ct);
            if (result.Item is null) return Results.BadRequest(result);
            return Results.Created($"/api/admin/consultations/{result.Item.Id}", result);
        });
    }
}
