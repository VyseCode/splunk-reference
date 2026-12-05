import { apiErrorResponse } from "@/lib/api-errors";
import { savedSearchInputSchema } from "@/lib/schemas";
import { createSavedSearch, listSavedSearches } from "@/lib/services/record-service";

export async function GET() {
  try {
    return Response.json({ searches: await listSavedSearches() });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/saved-searches");
  }
}

export async function POST(request: Request) {
  try {
    const input = savedSearchInputSchema.parse(await request.json());
    const search = await createSavedSearch(input);
    return Response.json({ search }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/saved-searches");
  }
}
