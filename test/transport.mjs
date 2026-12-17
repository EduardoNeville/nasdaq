// Offline transport check: stubs globalThis.fetch with fixtures so cache,
// single-flight, byte cap and error mapping are asserted without the network.
// `node test/transport.mjs` prints "transport ok" and exits 0.
import assert from 'node:assert/strict';
import { nasdaqJson } from '../lib/nasdaq.mjs';

const realFetch = globalThis.fetch;
const calls = [];
let respond = () => new Response('{}');
globalThis.fetch = async (url) => { calls.push(String(url)); return respond(String(url)); };

const count = (url) => calls.filter((c) => c === url).length;
const json = (v, init) => new Response(JSON.stringify(v), init);
const rejectsWith = async (promise, code, extra = () => true) => {
  await assert.rejects(promise, (e) => {
    assert.equal(e.code, code);
    assert.ok(extra(e), `unexpected error: ${e.message}`);
    return true;
  });
};

const U = (name) => `https://api.nasdaq.com/api/transport-test/${name}`;

try {
  // cache hit: two sequential identical calls share one fetch and one value.
  const hitUrl = U('cache-hit');
  respond = () => json({ cached: calls.length });
  const first = await nasdaqJson(hitUrl);
  const second = await nasdaqJson(hitUrl);
  assert.equal(count(hitUrl), 1);
  assert.equal(first, second);

  // ttl expiry: an already-expired entry refetches.
  const ttlUrl = U('ttl-expiry');
  respond = () => json({ fresh: true });
  await nasdaqJson(ttlUrl, {}, { ttl: -1 });
  await nasdaqJson(ttlUrl, {}, { ttl: -1 });
  assert.equal(count(ttlUrl), 2);

  // bound: 200 entries max, oldest evicted first, newest kept.
  respond = () => json({ row: calls.length });
  const boundUrls = Array.from({ length: 201 }, (_, i) => U(`bound-${i}`));
  for (const u of boundUrls) await nasdaqJson(u);
  const before = calls.length;
  for (const u of boundUrls) assert.equal(count(u), 1);
  await nasdaqJson(boundUrls[0]);
  assert.equal(calls.length, before + 1, 'evicted first URL refetched');
  await nasdaqJson(boundUrls[200]);
  assert.equal(calls.length, before + 1, 'newest URL still cached');

  // single-flight: concurrent identical URLs share one delayed fetch.
  const sfUrl = U('single-flight');
  let release;
  const gate = new Promise((r) => { release = r; });
  respond = async () => { await gate; return json({ shared: true }); };
  const p1 = nasdaqJson(sfUrl);
  const p2 = nasdaqJson(sfUrl);
  release();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(count(sfUrl), 1);
  assert.equal(r1, r2);

  // failure dropped: a rejected fetch is not cached or shared, so retry fetches.
  const failUrl = U('failure-dropped');
  let attempts = 0;
  respond = () => { if (++attempts === 1) throw new Error('network down'); return json({ recovered: true }); };
  await rejectsWith(nasdaqJson(failUrl), 'fetch_failure');
  const recovered = await nasdaqJson(failUrl);
  assert.deepEqual(recovered, { recovered: true });
  assert.equal(count(failUrl), 2);

  // byte cap: oversized 2xx bodies are rejected, small ones pass.
  const bigUrl = U('byte-cap-big');
  respond = () => new Response('x'.repeat(64));
  await rejectsWith(nasdaqJson(bigUrl, {}, { maxBytes: 32 }), 'upstream_error', (e) => /bytes/.test(e.message));
  const smallUrl = U('byte-cap-small');
  respond = () => json({ small: true });
  assert.deepEqual(await nasdaqJson(smallUrl, {}, { maxBytes: 32 }), { small: true });

  // error map: status codes, non-JSON, status.rCode and fetch failure.
  respond = () => new Response('', { status: 429 });
  await rejectsWith(nasdaqJson(U('e-429')), 'rate_limited');
  respond = () => new Response('', { status: 500 });
  await rejectsWith(nasdaqJson(U('e-500')), 'upstream_error');
  respond = () => new Response('<html>nope</html>');
  await rejectsWith(nasdaqJson(U('e-nonjson')), 'upstream_invalid');
  respond = () => json({ data: null, status: { rCode: 400, bCodeMessage: [{ errorMessage: 'Bad Symbol' }] } });
  await rejectsWith(nasdaqJson(U('e-r400')), 'invalid_input');
  respond = () => json({ data: null, status: { rCode: 500 } });
  await rejectsWith(nasdaqJson(U('e-r500')), 'upstream_error');
  respond = () => { throw new Error('socket hang up'); };
  await rejectsWith(nasdaqJson(U('e-fetch')), 'fetch_failure');
} finally {
  globalThis.fetch = realFetch;
}

console.log('transport ok');
