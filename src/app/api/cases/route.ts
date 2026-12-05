import { apiErrorResponse } from "@/lib/api-errors";
import { caseInputSchema } from "@/lib/schemas";
import { createInvestigationCase, listInvestigationCases } from "@/lib/services/record-service";

export async function GET() {
  try {
    return Response.json({ cases: await listInvestigationCases() });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/cases");
  }
}

export async function POST(request: Request) {
  try {
    const input = caseInputSchema.parse(await request.json());
    const investigation = await createInvestigationCase(input);
    return Response.json({ case: investigation }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/cases");
  }
}
