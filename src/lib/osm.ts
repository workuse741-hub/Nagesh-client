export interface OsmPlace {
  id: string;
  osmType: 'node' | 'way' | 'relation';
  osmId: number;
  name: string;
  category: string;
  latitude: number;
  longitude: number;
  address: string;
  phone: string;
  website: string;
  openingHours: string;
  cuisine: string;
}

export interface GeocodedArea {
  displayName: string;
  lat: number;
  lon: number;
  boundingBox: [south: number, north: number, west: number, east: number];
  via: string;
}

export class GeoError extends Error {
  kind: 'blocked' | 'not_found' | 'network' | 'timeout' | 'rate_limited' | 'http';
  status?: number;
  diagnostics?: string[];
  constructor(kind: GeoError['kind'], message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

const IDENTIFY = 'AILeadHunter/1.0 (free lead research tool; browser app)';
const NOMINATIM_TIMEOUT_MS = 15000;
const OVERPASS_TIMEOUT_MS = 45000;
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function classifyFetchError(err: unknown, service: string): GeoError {
  if (err instanceof GeoError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new GeoError('timeout', `${service} took too long to respond. Please retry in a moment.`);
  }
  return new GeoError('network', `Could not reach ${service}. Check your internet connection and retry.`);
}

// ---------------------------------------------------------------------------
// Geocoding (city / area only) — Nominatim first, Photon (komoot) as fallback.
// Both are free public OpenStreetMap-based services; no API key, no payment.
// ---------------------------------------------------------------------------

function bboxAround(lat: number, lon: number, delta = 0.25): [number, number, number, number] {
  return [lat - delta, lat + delta, lon - delta, lon + delta];
}

async function geocodeNominatim(query: string): Promise<GeocodedArea> {
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=jsonv2&limit=1&polygon_geojson=0`;
  let res: Response;
  try {
    res = await fetchWithTimeout(
      url,
      { headers: { 'Accept': 'application/json', 'X-App-Ident': IDENTIFY } },
      NOMINATIM_TIMEOUT_MS
    );
  } catch (err) {
    throw classifyFetchError(err, 'OpenStreetMap (Nominatim)');
  }
  if (res.status === 403 || res.status === 406 || res.status === 429) {
    throw new GeoError('blocked', `Nominatim refused the request (HTTP ${res.status}). Trying the backup geocoder…`, res.status);
  }
  if (!res.ok) {
    throw new GeoError('http', `Nominatim returned HTTP ${res.status}. Trying the backup geocoder…`, res.status);
  }
  const data = (await res.json()) as { display_name: string; lat: string; lon: string; boundingbox: string[] }[];
  if (!Array.isArray(data) || data.length === 0) {
    throw new GeoError('not_found', `"${query}" was not found on OpenStreetMap.`);
  }
  const hit = data[0];
  const bb = hit.boundingbox.map(Number) as [number, number, number, number];
  return {
    displayName: hit.display_name,
    lat: Number(hit.lat),
    lon: Number(hit.lon),
    boundingBox: [bb[0], bb[1], bb[2], bb[3]],
    via: 'Nominatim',
  };
}

async function geocodePhoton(query: string): Promise<GeocodedArea> {
  let res: Response;
  try {
    res = await fetchWithTimeout(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1`,
      { headers: { 'Accept': 'application/json' } },
      NOMINATIM_TIMEOUT_MS
    );
  } catch (err) {
    throw classifyFetchError(err, 'the backup geocoder (Photon)');
  }
  if (res.status === 429) {
    throw new GeoError('rate_limited', 'The free geocoding service is rate-limiting requests. Wait a minute and retry.', res.status);
  }
  if (!res.ok) {
    throw new GeoError('http', `Backup geocoder returned HTTP ${res.status}.`, res.status);
  }
  const data = (await res.json()) as {
    features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[];
  };
  const hit = data.features?.[0];
  if (!hit) throw new GeoError('not_found', `"${query}" was not found on OpenStreetMap.`);
  const [lon, lat] = hit.geometry.coordinates;
  const p = hit.properties;
  const displayName = [p.name, p.city, p.state, p.country].filter(Boolean).join(', ') || query;
  return { displayName, lat, lon, boundingBox: bboxAround(lat, lon), via: 'Photon' };
}

/**
 * Geocode a city or an area within a city. Category and business name are
 * never part of the geocoding query — they are applied later by Overpass.
 */
export async function geocodeArea(city: string, area: string): Promise<GeocodedArea> {
  const cleanCity = city.trim();
  const cleanArea = area.trim();
  if (!cleanCity && !cleanArea) {
    throw new GeoError('not_found', 'Enter a city or an area to search.');
  }

  const attempts: { query: string; label: string }[] = [];
  if (cleanArea && cleanCity) {
    attempts.push({ query: `${cleanArea}, ${cleanCity}, India`, label: `${cleanArea} (${cleanCity})` });
  }
  if (cleanCity) {
    attempts.push({ query: `${cleanCity}, India`, label: cleanCity });
  } else {
    attempts.push({ query: cleanArea, label: cleanArea });
  }

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      try {
        return await geocodeNominatim(attempt.query);
      } catch (nominatimErr) {
        if (nominatimErr instanceof GeoError && nominatimErr.kind === 'not_found') {
          // Genuinely unknown place name — don't blame the service, just report it.
          errors.push(`${attempt.label}: not found on OpenStreetMap.`);
          continue;
        }
        // Service blocked/failed — fall back to Photon before giving up on this query.
        return await geocodePhoton(attempt.query);
      }
    } catch (err) {
      if (err instanceof GeoError && err.kind === 'not_found') {
        errors.push(`${attempt.label}: not found on OpenStreetMap.`);
        continue;
      }
      errors.push(`${attempt.label}: ${err instanceof Error ? err.message : String(err)}`);
      continue;
    }
  }
  throw new GeoError('not_found', errors.join(' ') || 'Location could not be geocoded.');
}

// ---------------------------------------------------------------------------
// Overpass business search
// ---------------------------------------------------------------------------

/** Maps an app business category to OpenStreetMap tag filters. */
export const CATEGORY_OSM_FILTERS: Record<string, string[]> = {
  Restaurants: ['amenity=restaurant', 'amenity=fast_food', 'amenity=cafe'],
  'Dental Clinics': ['amenity=dentist', 'healthcare=dentist'],
  Hospitals: ['amenity=hospital', 'amenity=clinic', 'healthcare=hospital'],
  Gyms: ['leisure=fitness_centre', 'leisure=sports_centre'],
  'Real Estate': ['office=estate_agent'],
  Hotels: ['tourism=hotel', 'tourism=guest_house', 'tourism=hostel'],
  Salons: ['shop=hairdresser', 'shop=beauty', 'shop=massage'],
  'Coaching Institutes': ['amenity=training', 'amenity=school', 'amenity=college'],
  'Retail Stores': ['shop=clothes', 'shop=supermarket', 'shop=convenience', 'shop=bakery', 'shop=electronics'],
  Startups: ['office=company', 'office=it', 'office=coworking'],
  'Other businesses': ['shop', 'office', 'amenity=restaurant', 'amenity=clinic'],
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function buildOverpassQuery(
  filters: string[],
  bbox: [number, number, number, number],
  nameFilter: string
): string {
  const [south, north, west, east] = bbox;
  const bboxStr = `${south},${west},${north},${east}`;
  const nameRegex = nameFilter.trim()
    ? `[name~"${nameFilter.trim().replace(/[\\/"^$]/g, '')}",i]`
    : '';
  const parts: string[] = [];
  for (const filter of filters) {
    const isBare = !filter.includes('=');
    const key = isBare ? filter : filter.split('=')[0];
    const value = isBare ? '' : filter.split('=')[1];
    const tag = isBare ? `[${key}]` : `[${key}=${value}]`;
    for (const el of ['node', 'way']) {
      parts.push(`  ${el}(${bboxStr})[${tag}]${nameRegex}[name];`);
    }
  }
  return `[out:json][timeout:25];\n${parts.join('\n')}\nout center 60;`;
}

export interface OverpassResult {
  places: OsmPlace[];
  endpointUsed: string;
  diagnostics: string[];
}

export async function runOverpassQuery(query: string): Promise<OverpassResult> {
  const diagnostics: string[] = [];
  let lastError: Error | null = null;
  // One attempt per endpoint, then a single retry round after a short pause —
  // enough to ride out brief gateway hiccups without hammering the free servers.
  for (let round = 0; round < 2; round++) {
    if (round === 1) {
      await sleep(3000);
      diagnostics.push('retry round: retrying all mirrors once after a 3s pause');
    }
    for (const endpoint of OVERPASS_ENDPOINTS) {
      const host = new URL(endpoint).host;
      try {
        const res = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' },
            body: `data=${encodeURIComponent(query)}`,
          },
          OVERPASS_TIMEOUT_MS
        );
        if (res.status === 429) {
          diagnostics.push(`${host}: rate-limited (HTTP 429)`);
          lastError = new GeoError('rate_limited', 'The free OpenStreetMap servers are rate-limiting requests right now. Wait about a minute and retry.');
          continue;
        }
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          diagnostics.push(`${host}: at capacity (HTTP ${res.status})`);
          lastError = new GeoError(
            'http',
            'The free OpenStreetMap servers are at capacity right now. Their own guidance is to retry with a longer pause — press Retry in about a minute.',
            res.status
          );
          continue;
        }
        if (!res.ok) {
          diagnostics.push(`${host}: HTTP ${res.status}`);
          lastError = new Error(`OpenStreetMap server ${host} returned HTTP ${res.status}.`);
          continue;
        }
        const text = await res.text();
        if (text.trimStart().startsWith('<') || text.trimStart().startsWith('#')) {
          // Overpass can return HTML/XML/plain-text error bodies even with HTTP 200
          diagnostics.push(`${host}: returned an error page (gateway or backend issue)`);
          lastError = new Error(`OpenStreetMap server ${host} is having temporary problems.`);
          continue;
        }
        const data = JSON.parse(text) as {
          elements: {
            type: string;
            id: number;
            lat?: number;
            lon?: number;
            center?: { lat: number; lon: number };
            tags?: Record<string, string>;
          }[];
        };
        diagnostics.push(`${host}: OK`);
        return { places: normalizeElements(data.elements ?? []), endpointUsed: host, diagnostics };
      } catch (err) {
        const geo = err instanceof GeoError ? err : classifyFetchError(err, `OpenStreetMap server ${host}`);
        diagnostics.push(`${host}: ${geo.message}`);
        lastError = geo;
      }
    }
  }
  const withDiag = lastError instanceof Error ? lastError : new Error('OpenStreetMap search failed.');
  (withDiag as GeoError & { diagnostics?: string[] }).diagnostics = diagnostics;
  throw withDiag;
}

function normalizeElements(
  elements: {
    type: string;
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }[]
): OsmPlace[] {
  const out: OsmPlace[] = [];
  const seen = new Set<string>();
  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    if (!name) continue;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null || lon == null) continue;
    const key = name.toLowerCase() + '|' + lat.toFixed(4) + '|' + lon.toFixed(4);
    if (seen.has(key)) continue;
    seen.add(key);
    const tagKey = Object.entries(tags).find(([k]) =>
      ['amenity', 'shop', 'office', 'healthcare', 'leisure', 'tourism'].includes(k)
    );
    const category = tagKey ? `${tagKey[0]}=${tagKey[1]}` : 'business';
    const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    const locality = tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:city'] || '';
    out.push({
      id: `${el.type}/${el.id}`,
      osmType: el.type as 'node' | 'way' | 'relation',
      osmId: el.id,
      name,
      category,
      latitude: lat,
      longitude: lon,
      address: [street, locality].filter(Boolean).join(', '),
      phone: tags.phone || tags['contact:phone'] || '',
      website: tags.website || tags['contact:website'] || '',
      openingHours: tags.opening_hours || '',
      cuisine: tags.cuisine || '',
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export function categoryFromOsmTags(category: string): string {
  const map: Record<string, string> = {
    'amenity=restaurant': 'Restaurants',
    'amenity=fast_food': 'Restaurants',
    'amenity=cafe': 'Restaurants',
    'amenity=dentist': 'Dental Clinics',
    'healthcare=dentist': 'Dental Clinics',
    'amenity=hospital': 'Hospitals',
    'healthcare=hospital': 'Hospitals',
    'amenity=clinic': 'Hospitals',
    'leisure=fitness_centre': 'Gyms',
    'leisure=sports_centre': 'Gyms',
    'office=estate_agent': 'Real Estate',
    'tourism=hotel': 'Hotels',
    'tourism=guest_house': 'Hotels',
    'tourism=hostel': 'Hotels',
    'shop=hairdresser': 'Salons',
    'shop=beauty': 'Salons',
    'shop=massage': 'Salons',
    'office=company': 'Startups',
    'office=it': 'Startups',
    'office=coworking': 'Startups',
  };
  if (map[category]) return map[category];
  if (category.startsWith('shop=')) return 'Retail Stores';
  if (category.startsWith('amenity=school') || category.startsWith('amenity=college') || category === 'amenity=training') return 'Coaching Institutes';
  return 'Other businesses';
}

export function osmLink(place: OsmPlace): string {
  return `https://www.openstreetmap.org/${place.osmType}/${place.osmId}`;
}

export function osmMapEmbedLink(place: OsmPlace): string {
  const d = 0.004;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${place.longitude - d}%2C${place.latitude - d}%2C${place.longitude + d}%2C${place.latitude + d}&layer=mapnik&marker=${place.latitude}%2C${place.longitude}`;
}
