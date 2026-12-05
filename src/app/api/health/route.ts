import { apiErrorResponse } from "@/lib/api-errors";
import { getIndexedDataSummary } from "@/lib/services/event-service";

export async function GET() {
  try {
    const data = await getIndexedDataSummary();
    return Response.json({ status: "healthy", source: "local-fixtures", ...data });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/health");
  }
}
