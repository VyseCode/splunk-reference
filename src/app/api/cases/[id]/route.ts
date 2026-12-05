import { apiErrorResponse } from "@/lib/api-errors";
import { caseUpdateSchema } from "@/lib/schemas";
import { updateInvestigationCase } from "@/lib/services/record-service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const input = caseUpdateSchema.parse(await request.json());
    const investigation = await updateInvestigationCase(id, input);
    return investigation
      ? Response.json({ case: investigation })
      : Response.json({ error: "Investigation case not found." }, { status: 404 });
  } catch (error) {
    return apiErrorResponse(error, "PATCH /api/cases/[id]");
  }
}
