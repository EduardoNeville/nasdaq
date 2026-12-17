// Offline contract check: no network, upstream fetch is stubbed. `node
// test/contract.mjs` prints "contract ok" and exits 0.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PROVIDER, ENDPOINTS, HANDLERS } from '../handler.mjs';
import { createServer } from '../server.mjs';
import { ToolError, num, text, symbolParam, ymd, clampLimit, clampOffset } from '../lib/nasdaq.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const realFetch = globalThis.fetch;
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json' },
});

// -- lib/nasdaq.mjs parse helpers -------------------------------------------
assert.equal(num('$338.45'), 338.45);
assert.equal(num('1,234'), 1234);
assert.equal(num('0.32%'), 0.32);
assert.equal(num('(1,234)'), -1234);
assert.equal(num('N/A'), null);
assert.equal(num(''), null);
assert.equal(num(42), 42);
assert.equal(num('garbage'), null);
assert.equal(num(NaN), null);

assert.equal(text('<b>Hello</b>  &amp;  <i>world</i>'), 'Hello & world');
assert.equal(text('&#65;&#x42;'), 'AB');
assert.equal(text('  <p> spaced \n  out </p> '), 'spaced out');
assert.equal(text(''), null);
assert.equal(text('<br>'), null);

assert.equal(symbolParam('aapl'), 'AAPL');
assert.equal(symbolParam('BRK.B'), 'BRK.B');
assert.equal(symbolParam('', { required: false }), null);
assert.equal(symbolParam(undefined, { required: false }), null);
assert.throws(() => symbolParam('bad symbol!'), (e) => e instanceof ToolError && e.code === 'invalid_input');
assert.throws(() => symbolParam(''), (e) => e instanceof ToolError && e.code === 'invalid_input');
assert.throws(() => symbolParam('A'.repeat(16)), (e) => e instanceof ToolError && e.code === 'invalid_input');

assert.equal(ymd('2026-12-15', 'fallback'), '2026-12-15');
assert.equal(ymd('', '2026-01-02'), '2026-01-02');
assert.equal(ymd(undefined, '2026-01-02'), '2026-01-02');
assert.throws(() => ymd('2026/12/15'), (e) => e instanceof ToolError && e.code === 'invalid_input');

assert.equal(clampLimit(10, 5, 50), 10);
assert.equal(clampLimit(100, 5, 50), 50);
assert.equal(clampLimit(undefined, 5, 50), 5);
assert.equal(clampLimit(0, 5, 50), 5);
assert.equal(clampLimit('abc', 5, 50), 5);
assert.equal(clampOffset(10), 10);
assert.equal(clampOffset(0), 0);
assert.equal(clampOffset(-1), 0);
assert.equal(clampOffset(undefined), 0);
assert.equal(clampOffset(2.5), 0);

// -- module invariants -------------------------------------------------------
assert.equal(PROVIDER.id, 'nasdaq');
assert.equal(ENDPOINTS.length, 20);
const ids = ENDPOINTS.map((e) => e.id);
assert.equal(new Set(ids).size, 20);
for (const e of ENDPOINTS) {
  assert.ok(e.id.startsWith('nasdaq--'), e.id);
  assert.equal(e.handler, e.id);
  assert.equal(e.provider, 'nasdaq');
  assert.equal(e.price_micros, 0);
  assert.equal(e.category, 'equities');
  assert.equal(e.input.type, 'object');
  assert.equal(e.input.additionalProperties, false);
}
assert.deepEqual(Object.keys(HANDLERS), ids);
for (const id of ids) assert.equal(typeof HANDLERS[id], 'function', id);

// -- server HTTP contract ----------------------------------------------------
const quoteFixture = (symbol) => ({
  data: {
    symbol,
    companyName: 'Test Corp',
    exchange: 'TEST',
    assetClass: 'stocks',
    marketStatus: 'Closed',
    primaryData: {
      lastSalePrice: '$1.00',
      netChange: '+0.01',
      percentageChange: '0.32%',
      bidPrice: 'N/A',
      askPrice: 'N/A',
      volume: '1,234',
      deltaIndicator: 'up',
      lastTradeTimestamp: 'Dec 15, 2026',
      isRealTime: false,
    },
  },
  status: { rCode: 200 },
});

let upstream = null;
let upstreamCalls = 0;
const stubFetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input.url;
  if (url.startsWith('https://api.nasdaq.com') || url.startsWith('https://www.nasdaq.com')) {
    upstreamCalls++;
    if (!upstream) throw new Error(`unexpected upstream fetch: ${url}`);
    return upstream(url, init);
  }
  return realFetch(input, init);
};

const startChild = () => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  const timer = setTimeout(() => reject(new Error(`server.mjs PORT=0 timed out: ${err}`)), 5000);
  child.stdout.on('data', (chunk) => {
    out += chunk;
    const m = out.match(/localhost:(\d+)/);
    if (m) {
      clearTimeout(timer);
      resolve({ child, port: Number(m[1]) });
    }
  });
  child.stderr.on('data', (chunk) => { err += chunk; });
  child.on('exit', (code) => {
    clearTimeout(timer);
    reject(new Error(`server.mjs exited ${code}: ${err}`));
  });
});

const stopChild = async (child) => {
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill();
  await new Promise((resolve) => {
    child.once('exit', resolve);
    setTimeout(resolve, 1000).unref();
  });
};

let server;
try {
  globalThis.fetch = stubFetch;
  server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body, headers = {}) => realFetch(`${base}/v1/run`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const expectError = async (resOrPromise, status, code) => {
    const res = await resOrPromise;
    const body = await res.json();
    assert.equal(res.status, status, `status for ${code}`);
    assert.equal(body.ok, false);
    assert.equal(body.error.code, code);
    assert.equal(typeof body.error.message, 'string');
  };

  // health
  let r = await realFetch(`${base}/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, provider: 'nasdaq', endpoints: 20 });

  // openapi
  r = await realFetch(`${base}/openapi.json`);
  assert.equal(r.status, 200);
  const doc = await r.json();
  assert.equal(doc.openapi, '3.1.0');
  assert.deepEqual(doc.paths['/v1/run'].post.requestBody.content['application/json'].schema.properties.endpoint.enum, ids);
  assert.ok(doc.paths['/health'].get);
  assert.deepEqual(Object.keys(doc.components.schemas), ids);
  for (const id of ids) assert.equal(doc.components.schemas[id]['x-handler'], id);

  // routes
  await expectError(realFetch(`${base}/nope`), 404, 'not_found');
  await expectError(realFetch(`${base}/v1/run`), 404, 'not_found');

  // malformed / non-object bodies and inputs, handler validation: no fetch ever
  const beforeValidate = upstreamCalls;
  await expectError(post('{"endpoint":'), 400, 'invalid_input');
  const huge = JSON.stringify({ endpoint: 'nasdaq--get_stock_quote', input: { symbol: 'CTSB', padding: 'a'.repeat(1_100_000) } });
  assert.ok(huge.length > 1_000_000);
  // The oversized body is rejected before it drains, so close that socket
  // instead of handing an unfinished one back to the fetch keep-alive pool.
  await expectError(post(huge, { connection: 'close' }), 400, 'invalid_input');
  for (const raw of ['null', '[]', '"x"', '123']) await expectError(post(raw), 400, 'invalid_input');
  for (const input of ['x', [], null]) {
    await expectError(post({ endpoint: 'nasdaq--get_stock_quote', input }), 400, 'invalid_input');
  }
  await expectError(post({ endpoint: 'nasdaq--nope', input: {} }), 404, 'unknown_endpoint');
  await expectError(post({ endpoint: 'nasdaq--get_stock_quote', input: {} }), 400, 'invalid_input');
  await expectError(post({ endpoint: 'nasdaq--get_stock_quote', input: { symbol: 'bad symbol!' } }), 400, 'invalid_input');
  await expectError(post({ endpoint: 'nasdaq--get_stock_quote', input: { symbol: 'CTSEC', asset_class: 'bogus' } }), 400, 'invalid_input');
  assert.equal(upstreamCalls, beforeValidate, 'validation must not fetch');

  // success with stubbed fixture
  upstream = () => jsonResponse(quoteFixture('CTSTA'));
  const okRes = await post({ endpoint: 'nasdaq--get_stock_quote', input: { symbol: 'CTSTA' } });
  const okBody = await okRes.json();
  assert.equal(okRes.status, 200);
  assert.equal(okBody.ok, true);
  assert.equal(okBody.endpoint, 'nasdaq--get_stock_quote');
  assert.equal(okBody.data.symbol, 'CTSTA');
  assert.equal(okBody.data.lastSalePrice, 1);
  assert.equal(okBody.data.volume, 1234);
  assert.equal(okBody.data.bidPrice, null);

  await expectError(post({ endpoint: 'nasdaq--nope', input: {} }), 404, 'unknown_endpoint');

  // upstream error mapping on distinct symbols
  const upstreamCase = async (symbol, fixture, status, code) => {
    upstream = fixture;
    await expectError(post({ endpoint: 'nasdaq--get_stock_quote', input: { symbol } }), status, code);
  };
  await upstreamCase('CTSB',
    () => jsonResponse({ data: null, status: { rCode: 400, bCodeMessage: [{ errorMessage: 'bad symbol' }] } }),
    400, 'invalid_input');
  await upstreamCase('CTSC',
    () => jsonResponse({ data: null, status: { rCode: 500 } }),
    502, 'upstream_error');
  await upstreamCase('CTSD', () => jsonResponse({ message: 'slow down' }, 429), 429, 'rate_limited');
  await upstreamCase('CTSE', () => jsonResponse({}, 500), 502, 'upstream_error');
  await upstreamCase('CTSF', () => new Response('not json', { status: 200 }), 502, 'upstream_invalid');
  await upstreamCase('CTSG', () => { throw new TypeError('network down'); }, 502, 'fetch_failure');
  await upstreamCase('CTSH', () => jsonResponse({ data: null, status: { rCode: 200 } }), 404, 'not_found');

  // PORT=0 process check
  const { child, port } = await startChild();
  try {
    assert.ok(Number.isInteger(port) && port > 0, `ephemeral port: ${port}`);
    const healthRes = await realFetch(`http://127.0.0.1:${port}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { ok: true, provider: 'nasdaq', endpoints: 20 });
  } finally {
    await stopChild(child);
  }

  console.log('contract ok');
} catch (e) {
  console.error(`FAIL: ${e.stack ?? e.message}`);
  process.exitCode = 1;
} finally {
  globalThis.fetch = realFetch;
  if (server) {
    server.close();
    server.closeAllConnections?.();
  }
}
