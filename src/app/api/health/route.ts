import { healthHandler } from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    return await healthHandler();
  } catch (error) {
    return apiError(error);
  }
}
