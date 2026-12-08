import { addTitleStreamHandler } from "@/lib/api/handlers";
import { apiError } from "@/lib/api/response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  try {
    return await addTitleStreamHandler(request);
  } catch (error) {
    return apiError(error);
  }
}
