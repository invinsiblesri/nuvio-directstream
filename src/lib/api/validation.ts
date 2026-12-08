import { z } from "zod";
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_PAGE_SIZE,
  MAX_URL_LENGTH,
} from "@/lib/constants";
import { ValidationError } from "@/lib/errors";
import type { LinkSort, LinkStatus } from "@/lib/types";

export const sessionSchema = z.object({
  token: z.string().min(1).max(256),
});

export const addLinkSchema = z
  .object({
    url: z.string().min(1).max(MAX_URL_LENGTH),
    displayName: z.string().max(MAX_DISPLAY_NAME_LENGTH).optional(),
    headers: z.record(z.string(), z.string()).optional(),
    proxyEnabled: z.boolean().optional().default(false),
    exposeHeaders: z.boolean().optional().default(false),
    reuseExisting: z.boolean().optional().default(false),
  })
  .strict();

export const updateLinkSchema = z
  .object({
    url: z.string().min(1).max(MAX_URL_LENGTH).optional(),
    displayName: z.string().max(MAX_DISPLAY_NAME_LENGTH).optional(),
    headers: z.record(z.string(), z.string()).nullable().optional(),
    proxyEnabled: z.boolean().optional(),
    exposeHeaders: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.url !== undefined ||
      value.displayName !== undefined ||
      value.headers !== undefined ||
      value.proxyEnabled !== undefined ||
      value.exposeHeaders !== undefined,
    { message: "Nothing to update." },
  );

export const addTitleStreamSchema = z
  .object({
    type: z.enum(["movie", "series"]),
    id: z.string().trim().min(1).max(512),
    url: z.string().min(1).max(MAX_URL_LENGTH),
    displayName: z.string().max(MAX_DISPLAY_NAME_LENGTH).optional(),
  })
  .strict();

export const testLinkSchema = z
  .object({
    url: z.string().min(1).max(MAX_URL_LENGTH),
    headers: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const statusValues: LinkStatus[] = [
  "ready",
  "possibly_compatible",
  "auth_required",
  "unsupported",
  "expired",
  "unreachable",
  "unknown",
];

const sortValues: LinkSort[] = ["recent", "oldest", "name"];

export interface ListQuery {
  page: number;
  limit: number;
  status?: LinkStatus;
  query?: string;
  sort: LinkSort;
}

export function parseListQuery(searchParams: URLSearchParams): ListQuery {
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "20", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(rawLimit, MAX_PAGE_SIZE)
    : 20;

  const rawStatus = searchParams.get("status");
  const status = rawStatus && statusValues.includes(rawStatus as LinkStatus)
    ? (rawStatus as LinkStatus)
    : undefined;

  const query = searchParams.get("q")?.trim().slice(0, 100) || undefined;

  const rawSort = searchParams.get("sort");
  const sort =
    rawSort && sortValues.includes(rawSort as LinkSort) ? (rawSort as LinkSort) : "recent";

  return { page, limit, status, query, sort };
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ValidationError("Send a JSON request body.");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new ValidationError(`${path}${issue?.message ?? "Invalid request body."}`);
  }

  return parsed.data;
}
