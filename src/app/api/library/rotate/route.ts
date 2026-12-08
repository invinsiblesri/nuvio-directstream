import { rotateTokenHandler } from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    return await rotateTokenHandler(request);
  } catch (error) {
    return apiError(error);
  }
}
