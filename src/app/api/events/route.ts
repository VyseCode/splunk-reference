import { apiErrorResponse } from "@/lib/api-errors";
import { searchEvents } from "@/lib/services/event-service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const result = await searchEvents({
      query: url.searchParams.get("query") ?? "",
      timeRange: url.searchParams.get("timeRange") ?? "24h",
      index: url.searchParams.get("index") ?? "*",
      sourcetype: url.searchParams.get("sourcetype") ?? "*",
      limit: url.searchParams.get("limit") ?? "50",
    });
    return Response.json(result);
  } catch (error) {
    return apiErrorResponse(error, "GET /api/events");
  }
}
