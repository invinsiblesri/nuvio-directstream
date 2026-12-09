import { Pool, type PoolConfig } from "pg";
import { DuplicateLinkError } from "@/lib/errors";
import type {
  LinkListOptions,
  LinkPatch,
  LinkRow,
  LibraryRow,
  LibraryStats,
  NewLinkRow,
  RateLimitResult,
  TitleStreamInput,
  TitleStreamType,
} from "@/lib/types";
import type { Repository } from "@/lib/repository/interface";

interface LinkDbRow {
  id: string;
  library_id: string;
  original_url: string;
  normalized_url_hash: string;
  display_name: string;
  host: string;
  status: string;
  status_detail: string | null;
  http_status: number | null;
  inspected_at: Date | null;
  size: string | number | null;
  mime: string | null;
  range_supported: boolean | null;
  auth_required: boolean | null;
  filename: string | null;
  final_host: string | null;
  encrypted_headers: string | null;
  header_count: number;
  proxy_enabled: boolean;
  expose_headers: boolean;
  poster_url?: string | null;
  logo_url?: string | null;
  background_url?: string | null;
  release_year?: number | null;
  transcode_provider?: string | null;
  transcode_video_id?: string | null;
  transcode_status?: string | null;
  transcode_playback_url?: string | null;
  transcode_error?: string | null;
  transcode_updated_at?: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapLink(row: LinkDbRow): LinkRow {
  return {
    id: row.id,
    libraryId: row.library_id,
    originalUrl: row.original_url,
    normalizedUrlHash: row.normalized_url_hash,
    displayName: row.display_name,
    host: row.host,
    status: row.status as LinkRow["status"],
    statusDetail: row.status_detail,
    httpStatus: row.http_status === null ? null : Number(row.http_status),
    inspectedAt: row.inspected_at ? new Date(row.inspected_at) : null,
    size: row.size === null ? null : Number(row.size),
    mime: row.mime,
    rangeSupported: row.range_supported,
    authRequired: row.auth_required,
    filename: row.filename,
    finalHost: row.final_host,
    encryptedHeaders: row.encrypted_headers,
    headerCount: Number(row.header_count),
    proxyEnabled: row.proxy_enabled,
    exposeHeaders: row.expose_headers,
    posterUrl: row.poster_url ?? null,
    logoUrl: row.logo_url ?? null,
    backgroundUrl: row.background_url ?? null,
    releaseYear: row.release_year ?? null,
    transcodeProvider: row.transcode_provider ?? null,
    transcodeVideoId: row.transcode_video_id ?? null,
    transcodeStatus: (row.transcode_status ?? null) as LinkRow["transcodeStatus"],
    transcodePlaybackUrl: row.transcode_playback_url ?? null,
    transcodeError: row.transcode_error ?? null,
    transcodeUpdatedAt: row.transcode_updated_at ? new Date(row.transcode_updated_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function mapLibrary(row: {
  id: string;
  token_hash: string;
  created_at: Date;
}): LibraryRow {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    createdAt: new Date(row.created_at),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "23505"
  );
}

export function buildSslConfig(
  connectionString: string | undefined = process.env.DATABASE_URL,
): PoolConfig["ssl"] {
  const mode = (process.env.DATABASE_SSL ?? "auto").toLowerCase();

  if (mode === "disable" || mode === "false") return false;
  if (mode === "no-verify") return { rejectUnauthorized: false };
  if (mode === "require" || mode === "true") return { rejectUnauthorized: true };

  // auto
  try {
    const url = new URL(connectionString ?? "");
    if (url.searchParams.get("sslmode") === "disable") return false;
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) return false;
  } catch {
    // Fall through to TLS for unknown connection strings.
  }
  return { rejectUnauthorized: true };
}

export class PostgresRepository implements Repository {
  private readonly pool: Pool;

  constructor(connectionString: string, pool?: Pool) {
    this.pool =
      pool ??
      new Pool({
        connectionString,
        max: 3,
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 5_000,
        allowExitOnIdle: true,
        statement_timeout: 15_000,
        application_name: "nuvio-directstream",
        ssl: buildSslConfig(connectionString),
      });
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async ping(): Promise<void> {
    await this.pool.query("select 1");
  }

  async createLibrary(tokenHash: string): Promise<LibraryRow> {
    const result = await this.pool.query<{
      id: string;
      token_hash: string;
      created_at: Date;
    }>(
      "insert into libraries (token_hash) values ($1) returning id, token_hash, created_at",
      [tokenHash],
    );
    return mapLibrary(result.rows[0]);
  }

  async findLibraryByTokenHash(tokenHash: string): Promise<LibraryRow | null> {
    const result = await this.pool.query<{
      id: string;
      token_hash: string;
      created_at: Date;
    }>(
      "select id, token_hash, created_at from libraries where token_hash = $1 limit 1",
      [tokenHash],
    );
    return result.rows[0] ? mapLibrary(result.rows[0]) : null;
  }

  async rotateToken(libraryId: string, tokenHash: string): Promise<void> {
    await this.pool.query(
      "update libraries set token_hash = $2, rotated_at = now() where id = $1",
      [libraryId, tokenHash],
    );
  }

  async createLink(input: NewLinkRow): Promise<LinkRow> {
    try {
      const result = await this.pool.query<LinkDbRow>(
        `insert into links (
          id, library_id, original_url, normalized_url_hash, display_name, host,
          status, status_detail, http_status, inspected_at, size, mime,
          range_supported, auth_required, filename, final_host,
          encrypted_headers, header_count, proxy_enabled, expose_headers,
          poster_url, logo_url, background_url, release_year,
          transcode_provider, transcode_video_id, transcode_status,
          transcode_playback_url, transcode_error, transcode_updated_at
        ) values (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16,
          $17, $18, $19, $20,
          $21, $22, $23, $24,
          $25, $26, $27, $28, $29, $30
        ) returning *`,
        [
          input.id,
          input.libraryId,
          input.originalUrl,
          input.normalizedUrlHash,
          input.displayName,
          input.host,
          input.status,
          input.statusDetail,
          input.httpStatus,
          input.inspectedAt,
          input.size,
          input.mime,
          input.rangeSupported,
          input.authRequired,
          input.filename,
          input.finalHost,
          input.encryptedHeaders,
          input.headerCount,
          input.proxyEnabled,
          input.exposeHeaders,
          input.posterUrl ?? null,
          input.logoUrl ?? null,
          input.backgroundUrl ?? null,
          input.releaseYear ?? null,
          input.transcodeProvider ?? null,
          input.transcodeVideoId ?? null,
          input.transcodeStatus ?? null,
          input.transcodePlaybackUrl ?? null,
          input.transcodeError ?? null,
          input.transcodeUpdatedAt ?? null,
        ],
      );
      return mapLink(result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error)) throw new DuplicateLinkError();
      throw error;
    }
  }

  async findLinkByUrlHash(libraryId: string, urlHash: string): Promise<LinkRow | null> {
    const result = await this.pool.query<LinkDbRow>(
      "select * from links where library_id = $1 and normalized_url_hash = $2 limit 1",
      [libraryId, urlHash],
    );
    return result.rows[0] ? mapLink(result.rows[0]) : null;
  }

  async getLink(libraryId: string, id: string): Promise<LinkRow | null> {
    const result = await this.pool.query<LinkDbRow>(
      "select * from links where library_id = $1 and id = $2 limit 1",
      [libraryId, id],
    );
    return result.rows[0] ? mapLink(result.rows[0]) : null;
  }

  async attachTitleStream(input: TitleStreamInput): Promise<void> {
    await this.pool.query(
      `insert into title_streams (id, library_id, target_type, target_id, link_id)
       values ($1, $2, $3, $4, $5)
       on conflict (library_id, target_type, target_id, link_id) do nothing`,
      [input.id, input.libraryId, input.targetType, input.targetId, input.linkId],
    );
  }

  async listTitleStreams(
    libraryId: string,
    targetType: TitleStreamType,
    targetId: string,
  ): Promise<LinkRow[]> {
    const result = await this.pool.query<LinkDbRow>(
      `select l.*
       from title_streams ts
       join links l on l.id = ts.link_id and l.library_id = ts.library_id
       where ts.library_id = $1
         and ts.target_type = $2
         and ts.target_id = $3
       order by ts.created_at asc`,
      [libraryId, targetType, targetId],
    );
    return result.rows.map(mapLink);
  }

  async listLinks(
    libraryId: string,
    options: LinkListOptions,
  ): Promise<{ links: LinkRow[]; total: number }> {
    const values: unknown[] = [libraryId];
    const conditions = ["library_id = $1"];

    if (options.status) {
      values.push(options.status);
      conditions.push(`status = $${values.length}`);
    }

    if (options.query?.trim()) {
      values.push(`%${options.query.trim()}%`);
      conditions.push(`(display_name ilike $${values.length} or host ilike $${values.length})`);
    }

    // Fixed identifiers only: the sort value is never interpolated from input.
    const orderBy =
      options.sort === "oldest"
        ? "created_at asc"
        : options.sort === "name"
          ? "display_name asc, created_at desc"
          : "created_at desc";

    const where = conditions.join(" and ");
    const countValues = [...values];
    values.push(options.limit, options.offset);

    const [countResult, listResult] = await Promise.all([
      this.pool.query<{ total: string }>(`select count(*) as total from links where ${where}`, countValues),
      this.pool.query<LinkDbRow>(
        `select * from links where ${where} order by ${orderBy} limit $${values.length - 1} offset $${values.length}`,
        values,
      ),
    ]);

    return {
      links: listResult.rows.map(mapLink),
      total: Number(countResult.rows[0]?.total ?? 0),
    };
  }

  async updateLink(
    libraryId: string,
    id: string,
    patch: LinkPatch,
  ): Promise<LinkRow | null> {
    const sets: string[] = [];
    const values: unknown[] = [];

    const add = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };

    if (patch.displayName !== undefined) add("display_name", patch.displayName);
    if (patch.originalUrl !== undefined) add("original_url", patch.originalUrl);
    if (patch.normalizedUrlHash !== undefined) add("normalized_url_hash", patch.normalizedUrlHash);
    if (patch.host !== undefined) add("host", patch.host);
    if (patch.status !== undefined) add("status", patch.status);
    if (patch.statusDetail !== undefined) add("status_detail", patch.statusDetail);
    if (patch.httpStatus !== undefined) add("http_status", patch.httpStatus);
    if (patch.inspectedAt !== undefined) add("inspected_at", patch.inspectedAt);
    if (patch.size !== undefined) add("size", patch.size);
    if (patch.mime !== undefined) add("mime", patch.mime);
    if (patch.rangeSupported !== undefined) add("range_supported", patch.rangeSupported);
    if (patch.authRequired !== undefined) add("auth_required", patch.authRequired);
    if (patch.filename !== undefined) add("filename", patch.filename);
    if (patch.finalHost !== undefined) add("final_host", patch.finalHost);
    if (patch.encryptedHeaders !== undefined) add("encrypted_headers", patch.encryptedHeaders);
    if (patch.headerCount !== undefined) add("header_count", patch.headerCount);
    if (patch.proxyEnabled !== undefined) add("proxy_enabled", patch.proxyEnabled);
    if (patch.exposeHeaders !== undefined) add("expose_headers", patch.exposeHeaders);
    if (patch.posterUrl !== undefined) add("poster_url", patch.posterUrl);
    if (patch.logoUrl !== undefined) add("logo_url", patch.logoUrl);
    if (patch.backgroundUrl !== undefined) add("background_url", patch.backgroundUrl);
    if (patch.releaseYear !== undefined) add("release_year", patch.releaseYear);
    if (patch.transcodeProvider !== undefined) add("transcode_provider", patch.transcodeProvider);
    if (patch.transcodeVideoId !== undefined) add("transcode_video_id", patch.transcodeVideoId);
    if (patch.transcodeStatus !== undefined) add("transcode_status", patch.transcodeStatus);
    if (patch.transcodePlaybackUrl !== undefined) add("transcode_playback_url", patch.transcodePlaybackUrl);
    if (patch.transcodeError !== undefined) add("transcode_error", patch.transcodeError);
    if (patch.transcodeUpdatedAt !== undefined) add("transcode_updated_at", patch.transcodeUpdatedAt);

    values.push(libraryId);
    const libraryIndex = values.length;
    values.push(id);
    const idIndex = values.length;

    const setClause = sets.length ? `${sets.join(", ")}, ` : "";
    const result = await this.pool.query<LinkDbRow>(
      `update links set ${setClause}updated_at = now()
       where library_id = $${libraryIndex} and id = $${idIndex}
       returning *`,
      values,
    );
    return result.rows[0] ? mapLink(result.rows[0]) : null;
  }

  async deleteLink(libraryId: string, id: string): Promise<boolean> {
    const result = await this.pool.query(
      "delete from links where library_id = $1 and id = $2",
      [libraryId, id],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async getStats(libraryId: string): Promise<LibraryStats> {
    const result = await this.pool.query<{
      total: string;
      ready: string;
      needs_attention: string;
      proxied: string;
      with_headers: string;
    }>(
      `select
        count(*) as total,
        count(*) filter (where status = 'ready') as ready,
        count(*) filter (where status in ('auth_required', 'unreachable', 'expired', 'unsupported')) as needs_attention,
        count(*) filter (where proxy_enabled) as proxied,
        count(*) filter (where header_count > 0) as with_headers
       from links where library_id = $1`,
      [libraryId],
    );

    const row = result.rows[0];
    return {
      total: Number(row?.total ?? 0),
      ready: Number(row?.ready ?? 0),
      needsAttention: Number(row?.needs_attention ?? 0),
      proxied: Number(row?.proxied ?? 0),
      withHeaders: Number(row?.with_headers ?? 0),
    };
  }

  async consumeRateLimit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<RateLimitResult> {
    const result = await this.pool.query<{
      count: string;
      window_epoch: string;
    }>(
      `insert into rate_limits (key, window_start, count)
       values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 1)
       on conflict (key, window_start)
       do update set count = rate_limits.count + 1
       returning count, extract(epoch from window_start) as window_epoch`,
      [key, windowSeconds],
    );

    if (Math.random() < 0.01) {
      void this.pool
        .query("delete from rate_limits where window_start < now() - interval '2 days'")
        .catch(() => undefined);
    }

    const count = Number(result.rows[0]?.count ?? 0);
    const windowStart = Number(result.rows[0]?.window_epoch ?? 0);
    const retryAfterSeconds = Math.max(
      1,
      windowStart + windowSeconds - Date.now() / 1000,
    );

    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds,
    };
  }
}
