import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ingestEmailPayload } from "@/features/ingest/service";
import { emailIngestPayloadSchema } from "@/features/ingest/validation";

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        return NextResponse.json({ error: "Invalid ingest payload" }, { status: 400 });
      }
      throw error;
    }

    const payload = emailIngestPayloadSchema.parse(body);
    const result = await ingestEmailPayload(payload);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Invalid ingest payload", issues: error.issues }, { status: 400 });
    }
    throw error;
  }
}
