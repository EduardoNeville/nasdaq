// Shared transport for api.nasdaq.com. Every target is a constant origin, so
// there is no caller-supplied URL to guard; symbols are charset-checked and
// percent-encoded before they reach a path. No npm deps.

export class ToolError extends Error {
  constructor(code, message, details) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

// Nasdaq's edge silently blackholes HTTP/1.1 requests whose UA contains "bot"
// or "http" (verified 2026-12-14). A plain product token gets a normal 200; it
// is a descriptive identifier, not a spoofed browser session.
const UA = 'nasdaq-free-standin/0.1 (openoid.eduardoneville.com)';
const BASE = 'https://api.nasdaq.com';

// The smoke test and catalog retries repeat identical URLs; 60s is long enough
// to keep us polite and short enough that data is still live.
const cache = new Map();
const TTL = 60_000;
const MAX_BYTES = 4_000_000;
// Concurrent identical URLs share one upstream request; entries live only
// while that fetch is unsettled, so failures are never shared or cached.
const inflight = new Map();

// Cap the body as it streams so a huge upstream response cannot exhaust the
// container's 192 MB budget; throwing out of for-await cancels the stream.
async function readCapped(res, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body ?? []) {
    total += chunk.byteLength;
    if (total > maxBytes) throw new ToolError('upstream_error', `nasdaq response exceeds ${maxBytes} bytes`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function nasdaqJson(path, params = {}, { timeoutMs = 20_000, ttl = TTL, maxBytes = MAX_BYTES } = {}) {
  const url = path.startsWith('http') ? new URL(path) : new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const key = url.href;
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const pending = inflight.get(key);
  if (pending) return pending;

  const run = (async () => {
    const res = await fetch(key, {
      headers: { 'user-agent': UA, accept: 'application/json, text/plain, */*', 'accept-language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(timeoutMs),
    }).catch((e) => { throw new ToolError('fetch_failure', `${e.name}: ${e.message}`); });

    if (res.status >= 400) {
      await res.body?.cancel?.().catch(() => {});
      throw new ToolError(res.status === 429 ? 'rate_limited' : 'upstream_error', `nasdaq responded ${res.status}`, { status: res.status });
    }
    const text = await readCapped(res, maxBytes);
    let json;
    try { json = JSON.parse(text); } catch { throw new ToolError('upstream_invalid', 'nasdaq returned a non-JSON body'); }

    // Nasdaq reports bad input/unknown symbols as HTTP 200 with data:null and a
    // non-200 status.rCode. Without this check they look like empty successes.
    const rCode = json?.status?.rCode;
    if (rCode && rCode !== 200) {
      const msg = json.status?.bCodeMessage?.[0]?.errorMessage || `nasdaq rCode ${rCode}`;
      throw new ToolError(rCode === 400 ? 'invalid_input' : 'upstream_error', msg, { rCode });
    }

    cache.set(key, { until: Date.now() + ttl, value: json });
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    return json;
  })();
  inflight.set(key, run);
  try { return await run; } finally { if (inflight.get(key) === run) inflight.delete(key); }
}

export function symbolParam(value, { required = true } = {}) {
  const s = String(value ?? '').trim().toUpperCase();
  if (!s) {
    if (required) throw new ToolError('invalid_input', 'symbol is required');
    return null;
  }
  if (!/^[A-Z0-9.^=-]{1,15}$/.test(s)) {
    throw new ToolError('invalid_input', 'symbol must be 1-15 chars of A-Z 0-9 . ^ = -');
  }
  return encodeURIComponent(s);
}

const NA = /^(n\/?a|--|-|)$/i;

// Nasdaq sends numbers as display strings: "$338.45", "1,234,567", "0.32%",
// "N/A", and accounting negatives as "(1,234)". Percent signs are stripped
// too, so pct fields are in percent points.
export const num = (v) => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined) return null;
  const raw = String(v).trim();
  const negative = /^\(.*\)$/.test(raw);
  const s = raw.replace(/[$,%\s]/g, '').replace(/[()]/g, '');
  if (NA.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
};

export const clampLimit = (v, def, max) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? Math.min(n, max) : def;
};

export const clampOffset = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : 0;
};

export const ymd = (v, fallback) => {
  const s = String(v ?? '').trim();
  if (!s) return fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ToolError('invalid_input', 'date must be YYYY-MM-DD');
  return s;
};

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '...', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"' };

export const text = (v) => String(v ?? '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ''; } })
  .replace(/&#(\d+);/g, (_, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return ''; } })
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, ' ')
  .trim() || null;

// Nasdaq's row headers map keys to labels; keep the upstream key names so the
// rows stay stable, and surface the labels once at the top level.
export const rowsOf = (table) => (Array.isArray(table?.rows) ? table.rows : []);
