import { PARCEL_ERROR, type LatLng } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { logger } from "../../lib/logger";
import { redis } from "../../lib/redis";

/**
 * A place someone typed -> latitude/longitude, in any country, without
 * Google:
 * - UK postcodes: postcodes.io (open data, exact).
 * - Anything else ("Gulshan 1, Dhaka", "Rue de Rivoli, Paris", a postcode
 *   from another country): OpenStreetMap's Nominatim. Its free service
 *   allows one request a second and asks apps to say who they are, so
 *   lookups are paced through Redis and every answer is cached.
 * Results are cached in Redis for 30 days: places don't move.
 *
 * A name or number can mean many places ("1230" is a postcode in Dhaka,
 * Buenos Aires, Vienna…), so we take several answers and keep the one
 * nearest to where we already work (see `serviceArea`). The second stop of a
 * booking is matched to the first one, since both ends of a parcel are near.
 */
const UK_POSTCODE = /^[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}$/;
const CACHE_SECONDS = 30 * 24 * 60 * 60;

/** `postcode`: what we show for the place, the UK postcode or the area as typed. */
export type Place = { postcode: string; lat: number; lng: number };

/** "sw1a1aa" -> "SW1A 1AA", or null if it isn't a UK postcode shape. */
export function normalisePostcode(input: string): string | null {
  const compact = input.toUpperCase().replace(/\s+/g, "");
  if (!UK_POSTCODE.test(compact)) return null;
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}

/**
 * Enough to show an area without the address: a UK postcode's outward part
 * ("SW1A"), otherwise the first part of the area typed ("Gulshan 1").
 */
export function postcodeArea(postcode: string): string {
  const uk = normalisePostcode(postcode);
  if (uk) return uk.split(" ")[0] ?? uk;
  return (postcode.split(",")[0] ?? postcode).trim().slice(0, 30);
}

type LookupResponse = {
  result: {
    query: string;
    result: { postcode: string; latitude: number; longitude: number } | null;
  }[];
};

/**
 * Looks up several places at once: UK postcodes or any area, anywhere.
 * Unknown ones throw POSTCODE_NOT_FOUND.
 *
 * `near`: points that say where the people asking are (riders, recent
 * parcels, the rider's own spot). When a name matches several places, the
 * one closest to these wins; places found earlier in the same call count
 * first. Read only when a name is ambiguous.
 */
export async function geocodePostcodes(
  inputs: string[],
  near: () => Promise<AreaPoint[]> = async () => [],
): Promise<Place[]> {
  const results: (Place | null)[] = new Array(inputs.length).fill(null);
  const uk: { index: number; postcode: string }[] = [];
  for (const [index, input] of inputs.entries()) {
    const postcode = normalisePostcode(input);
    if (postcode) uk.push({ index, postcode });
  }
  if (uk.length > 0) {
    const found = await lookupUkPostcodes(
      uk.map((item) => item.postcode),
      uk.map((item) => inputs[item.index]!),
    );
    uk.forEach((item, i) => (results[item.index] = found[i]!));
  }
  let around: AreaPoint[] | null = null;
  for (const [index, input] of inputs.entries()) {
    if (results[index]) continue;
    const candidates = await searchPlace(input);
    if (candidates.length === 0) throw notFound(input);
    const found = results.filter((place): place is Place => place !== null);
    let refs: AreaPoint[] = found;
    if (refs.length === 0 && candidates.length > 1) refs = around ??= await near();
    results[index] = likeliestPlace(candidates, refs);
  }
  return results as Place[];
}

async function lookupUkPostcodes(postcodes: string[], inputs: string[]): Promise<Place[]> {
  const places = new Map<string, Place>();
  const cached = await redis.mget(postcodes.map((postcode) => `geo:pc:${postcode}`));
  cached.forEach((value, i) => {
    if (value) places.set(postcodes[i]!, JSON.parse(value) as Place);
  });

  const missing = [...new Set(postcodes.filter((postcode) => !places.has(postcode)))];
  if (missing.length > 0) {
    let body: LookupResponse;
    try {
      const response = await fetch("https://api.postcodes.io/postcodes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ postcodes: missing }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`postcodes.io answered ${response.status}`);
      body = (await response.json()) as LookupResponse;
    } catch (error) {
      logger.error({ err: error }, "Postcode lookup failed");
      throw new HttpError(
        503,
        "GEOCODER_DOWN",
        "We couldn't check the postcode just now. Please try again.",
      );
    }
    for (const item of body.result) {
      if (!item.result) continue;
      const place = {
        postcode: item.result.postcode,
        lat: item.result.latitude,
        lng: item.result.longitude,
      };
      const key = normalisePostcode(item.query);
      if (!key) continue;
      places.set(key, place);
      await redis.set(`geo:pc:${key}`, JSON.stringify(place), "EX", CACHE_SECONDS);
    }
  }

  return postcodes.map((postcode, i) => {
    const place = places.get(postcode);
    if (!place) throw notFound(inputs[i]!);
    return place;
  });
}

/* ---------------- Anywhere else: OpenStreetMap Nominatim ---------------- */

const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "Parcelo/1.0 (same-day parcel delivery app)";
const NOT_FOUND_CACHE_SECONDS = 24 * 60 * 60;

const CANDIDATES = 10;

type NominatimHit = { lat: string; lon: string };

/** What someone typed, tidied, for the cache key and the label we show. */
function cleanQuery(input: string): string {
  return input.trim().replace(/\s+/g, " ").slice(0, 80);
}

/** Waits for our turn: at most one Nominatim request a second, across every API process. */
async function nominatimTurn(): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (await redis.set("geo:nominatim:turn", "1", "PX", 1_100, "NX")) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new HttpError(503, "GEOCODER_BUSY", "Finding places is busy right now. Please try again.");
}

/**
 * The places a name could mean, anywhere in the world, best match first;
 * empty if there's no such place.
 */
export async function searchPlace(input: string): Promise<Place[]> {
  const query = cleanQuery(input);
  if (query.length < 2) return [];
  const key = `geo:places:${query.toLowerCase()}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached) as Place[];

  await nominatimTurn();
  let hits: NominatimHit[];
  try {
    const url = `${NOMINATIM}?format=jsonv2&limit=${CANDIDATES}&q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT, "accept-language": "en" },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) throw new Error(`Nominatim answered ${response.status}`);
    hits = (await response.json()) as NominatimHit[];
  } catch (error) {
    logger.error({ err: error }, "Place lookup failed");
    throw new HttpError(
      503,
      "GEOCODER_DOWN",
      "We couldn't look up that place just now. Please try again.",
    );
  }

  const places = hits
    .map((hit) => ({ postcode: query, lat: Number(hit.lat), lng: Number(hit.lon) }))
    .filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng));
  const seconds = places.length > 0 ? CACHE_SECONDS : NOT_FOUND_CACHE_SECONDS;
  await redis.set(key, JSON.stringify(places), "EX", seconds);
  return places;
}

/** A point that says where we work; riders count more than old parcels. */
export type AreaPoint = LatLng & { weight?: number };

const VOTE_KM = 50;

/**
 * The candidate most points vouch for: each point votes (its weight) for
 * every candidate within 50 km, so one odd point can't outvote the rest.
 * No votes at all: the candidate closest to any point. No points: the best
 * text match.
 */
export function likeliestPlace(candidates: Place[], refs: AreaPoint[]): Place {
  let best = candidates[0]!;
  if (refs.length === 0) return best;
  let bestVotes = 0;
  let bestKm = Infinity;
  for (const place of candidates) {
    let votes = 0;
    let km = Infinity;
    for (const ref of refs) {
      const away = haversineKm(place, ref);
      km = Math.min(km, away);
      if (away <= VOTE_KM) votes += ref.weight ?? 1;
    }
    if (votes > bestVotes || (bestVotes === 0 && votes === 0 && km < bestKm)) {
      [best, bestVotes, bestKm] = [place, votes, km];
    }
  }
  return best;
}

function notFound(input: string) {
  return new HttpError(
    422,
    PARCEL_ERROR.POSTCODE_NOT_FOUND,
    `We couldn't find "${input.trim()}". Check the postcode or area, e.g. "SW1A 1AA" or "Gulshan 1, Dhaka".`,
  );
}

/** Straight-line distance between two points, in kilometres. */
export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Roads aren't straight: a rough road distance from the straight line. */
export const ROAD_FACTOR = 1.3;
