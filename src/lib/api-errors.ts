import mongoose from "mongoose";
import { ZodError } from "zod";
import { SearchQueryError } from "@/lib/search-query";

export class ApiInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiInputError";
  }
}

export function apiErrorResponse(error: unknown, operation: string) {
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Please correct the highlighted input.",
        details: error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 },
    );
  }

  if (error instanceof SearchQueryError) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof ApiInputError) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  if (error instanceof SyntaxError) {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (error instanceof mongoose.Error.CastError) {
    return Response.json({ error: "The requested record could not be found." }, { status: 404 });
  }

  console.error(`[${operation}]`, error);
  return Response.json(
    { error: "The local data service is unavailable. Check MongoDB and retry." },
    { status: 503 },
  );
}
