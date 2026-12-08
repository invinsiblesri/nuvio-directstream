import { parseReleaseName } from "@/lib/release-name";

const TMDB_API_BASE = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";
const REQUEST_TIMEOUT_MS = 8_000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;

export interface TmdbPerson {
  name: string;
  character?: string | null;
  photo: string | null;
  tmdbId: number | null;
}

export interface TmdbCrewMember {
  name: string;
  job: string;
  department?: string | null;
  photo: string | null;
  tmdbId: number | null;
}

export interface TmdbMovieMetadata {
  name: string;
  year: number | null;
  posterUrl: string | null;
  logoUrl: string | null;
  backgroundUrl: string | null;
  tmdbId: number | null;
  description?: string | null;
  releaseInfo?: string | null;
  cast: TmdbPerson[];
  crew: TmdbCrewMember[];
  director: string[];
  writer: string[];
}

interface TmdbSearchMovie {
  id?: number;
  title?: string;
  original_title?: string;
  release_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string | null;
}

interface TmdbImages {
  logos?: Array<{
    file_path?: string | null;
    iso_639_1?: string | null;
  }>;
}

interface TmdbCredit {
  id?: number;
  name?: string;
  character?: string | null;
  job?: string | null;
  department?: string | null;
  profile_path?: string | null;
  order?: number;
}

interface TmdbCredits {
  cast?: TmdbCredit[];
  crew?: TmdbCredit[];
}

const WRITER_JOBS = new Set(["Writer", "Screenplay", "Story", "Teleplay"]);
const cache = new Map<string, { expiresAt: number; value: TmdbMovieMetadata | null }>();

function imageUrl(size: string, path: string | null | undefined): string | null {
  return path ? `${TMDB_IMAGE_BASE}/${size}${path}` : null;
}

async function tmdbJson<T>(
  pathname: string,
  query: Record<string, string | number | undefined>,
): Promise<T | null> {
  const token = process.env.TMDB_API_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();
  if (!token && !apiKey) return null;

  const url = new URL(`${TMDB_API_BASE}${pathname}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }
  if (apiKey) url.searchParams.set("api_key", apiKey);

  const headers = new Headers({ accept: "application/json" });
  if (token) headers.set("authorization", `Bearer ${token}`);

  try {
    const response = await fetch(url, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    // Metadata enrichment must never block saving/playing an authorized URL.
    return null;
  }
}

function scoreMovie(movie: TmdbSearchMovie, title: string, year: number | null): number {
  const wanted = title.toLowerCase().trim();
  const candidate = (movie.title ?? movie.original_title ?? "").toLowerCase().trim();
  const releaseYear = movie.release_date ? Number(movie.release_date.slice(0, 4)) : null;
  let score = 0;
  if (candidate === wanted) score += 4;
  if (candidate.includes(wanted) || wanted.includes(candidate)) score += 1;
  if (year && releaseYear === year) score += 3;
  if (movie.poster_path) score += 1;
  return score;
}

async function searchMovie(title: string, year: number | null): Promise<TmdbSearchMovie[]> {
  const common = { query: title.slice(0, 200), include_adult: "false", language: "en-US" };
  const first = await tmdbJson<{ results?: TmdbSearchMovie[] }>("/search/movie", {
    ...common,
    year: year ?? undefined,
  });
  const results = first?.results ?? [];
  if (results.length || !year) return results;

  const retry = await tmdbJson<{ results?: TmdbSearchMovie[] }>("/search/movie", common);
  return retry?.results ?? [];
}

function personName(value: TmdbCredit): string | null {
  return value.name?.trim() || null;
}

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}

async function findUncachedMovieMetadata(rawName: string): Promise<TmdbMovieMetadata | null> {
  const parsed = parseReleaseName(rawName);
  const title = parsed.title.trim();
  if (!title) return null;

  const results = await searchMovie(title, parsed.year);
  if (!results.length) return null;

  const movie = [...results].sort(
    (a, b) => scoreMovie(b, title, parsed.year) - scoreMovie(a, title, parsed.year),
  )[0];
  if (!movie?.id) return null;

  const releaseYear = movie.release_date ? Number(movie.release_date.slice(0, 4)) : null;
  const year = Number.isFinite(releaseYear) ? releaseYear : parsed.year;
  const movieTitle = movie.title || movie.original_title || title;

  const [images, credits] = await Promise.all([
    tmdbJson<TmdbImages>(`/movie/${movie.id}/images`, { include_image_language: "en,null" }),
    tmdbJson<TmdbCredits>(`/movie/${movie.id}/credits`, { language: "en-US" }),
  ]);

  let logoUrl: string | null = null;
  if (images?.logos?.length) {
    const logos = images.logos.filter((logo) => Boolean(logo.file_path));
    const preferred =
      logos.find((logo) => logo.iso_639_1 === "en" && logo.file_path?.endsWith(".png")) ??
      logos.find((logo) => logo.iso_639_1 === "en") ??
      logos.find((logo) => logo.iso_639_1 === null) ??
      logos[0];
    logoUrl = imageUrl("w300", preferred?.file_path);
  }

  const rawCast = [...(credits?.cast ?? [])]
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, 40);
  const rawCrew = [...(credits?.crew ?? [])].slice(0, 120);

  const cast: TmdbPerson[] = rawCast.flatMap((person) => {
    const name = personName(person);
    return name
      ? [{
          name,
          character: person.character?.trim() || null,
          photo: imageUrl("w185", person.profile_path),
          tmdbId: person.id ?? null,
        }]
      : [];
  });

  const crew: TmdbCrewMember[] = rawCrew.flatMap((person) => {
    const name = personName(person);
    if (!name || !person.job?.trim()) return [];
    return [{
      name,
      job: person.job.trim(),
      department: person.department?.trim() || null,
      photo: imageUrl("w185", person.profile_path),
      tmdbId: person.id ?? null,
    }];
  });

  const director = unique(
    rawCrew.filter((person) => person.job === "Director").map((person) => personName(person)),
  );
  const writer = unique(
    rawCrew.filter((person) => WRITER_JOBS.has(person.job ?? "")).map((person) => personName(person)),
  );

  return {
    name: [movieTitle, year].filter(Boolean).join(" "),
    year,
    posterUrl: imageUrl("w500", movie.poster_path),
    logoUrl,
    backgroundUrl: imageUrl("w1280", movie.backdrop_path),
    tmdbId: movie.id,
    description: movie.overview ?? null,
    releaseInfo: year ? String(year) : null,
    cast,
    crew,
    director,
    writer,
  };
}

export async function findTmdbMovieMetadata(rawName: string): Promise<TmdbMovieMetadata | null> {
  if (!process.env.TMDB_API_TOKEN?.trim() && !process.env.TMDB_API_KEY?.trim()) return null;

  const key = rawName.trim().toLowerCase().slice(0, 250);
  if (!key) return null;
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const value = await findUncachedMovieMetadata(rawName);
  cache.set(key, {
    value,
    expiresAt: Date.now() + (value ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
  });
  return value;
}
