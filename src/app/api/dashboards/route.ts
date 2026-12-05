import { apiErrorResponse } from "@/lib/api-errors";
import { dashboardInputSchema } from "@/lib/schemas";
import { createDashboard, listDashboards } from "@/lib/services/record-service";

export async function GET() {
  try {
    return Response.json({ dashboards: await listDashboards() });
  } catch (error) {
    return apiErrorResponse(error, "GET /api/dashboards");
  }
}

export async function POST(request: Request) {
  try {
    const input = dashboardInputSchema.parse(await request.json());
    const dashboard = await createDashboard(input);
    return Response.json({ dashboard }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "POST /api/dashboards");
  }
}
