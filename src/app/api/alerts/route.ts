import { apiErrorResponse } from "@/lib/api-errors";
import { alertInputSchema } from "@/lib/schemas";
import { createAlertRule, listAlertRules } from "@/lib/services/record-service";

export async function GET() {
  try {
    return Response.json({ alerts: await listAlertRules() });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/alerts");
  }
}

export async function POST(request: Request) {
  try {
    const input = alertInputSchema.parse(await request.json());
    const alert = await createAlertRule(input);
    return Response.json({ alert }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/alerts");
  }
}
