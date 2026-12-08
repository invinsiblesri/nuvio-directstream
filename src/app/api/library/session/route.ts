import { signInHandler } from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  try {
    return await signInHandler(request);
  } catch (error) {
    return apiError(error);
  }
}
