import { apiErrorResponse } from "@/lib/api-errors";
import { alertUpdateSchema } from "@/lib/schemas";
import { setAlertEnabled } from "@/lib/services/record-service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const input = alertUpdateSchema.parse(await request.json());
    const alert = await setAlertEnabled(id, input.enabled);
    return alert
      ? Response.json({ alert })
      : Response.json({ error: "Alert rule not found." }, { status: 404 });
  } catch (error) {
    return apiErrorResponse(error, "PATCH /api/alerts/[id]");
  }
}
