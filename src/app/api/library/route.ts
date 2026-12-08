import { getLibraryHandler } from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  try {
    return await getLibraryHandler(request);
  } catch (error) {
    return apiError(error);
  }
}
