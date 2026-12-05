import { apiErrorResponse } from "@/lib/api-errors";
import { getEventById } from "@/lib/services/event-service";

export async function GET(_request: Request, context: { params: Promise<{ eventId: string }> }) {
  try {
    const { eventId } = await context.params;
    const event = await getEventById(eventId);
    return event
      ? Response.json({ event })
      : Response.json({ error: "Event not found." }, { status: 404 });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/events/[eventId]");
  }
}
