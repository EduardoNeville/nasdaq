// HTTP front door for the native handlers: Openoid calls `POST /v1/run`. Node 22
// built-ins only.
import http from 'node:http';
import { PROVIDER, ENDPOINTS, HANDLERS } from './handler.mjs';

const STATUS = { invalid_input: 400, not_found: 404, rate_limited: 429 };

function send(res, status, body) {
  const json = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(json) });
  res.end(json);
}

// One operation per endpoint would advertise routes we do not serve, so the
// endpoint set lives in components.schemas and /v1/run stays the only path.
function openapi() {
  const schemas = Object.fromEntries(ENDPOINTS.map((e) => [e.id, {
    type: 'object',
    description: `${e.name} — ${e.description}`,
    ...e.input,
    'x-handler': e.handler,
  }]));
  return {
    openapi: '3.1.0',
    info: { title: `${PROVIDER.name} free stand-in`, version: '0.1.0', description: PROVIDER.description },
    paths: {
      '/v1/run': {
        post: {
          operationId: 'run',
          summary: 'Invoke one endpoint with its input object',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: {
              type: 'object',
              required: ['endpoint', 'input'],
              additionalProperties: false,
              properties: {
                endpoint: { type: 'string', enum: ENDPOINTS.map((e) => e.id) },
                input: { type: 'object' },
              },
            } } },
          },
          responses: { 200: { description: 'Endpoint result' }, 400: { description: 'Invalid input' }, 404: { description: 'Unknown endpoint' } },
        },
      },
      '/health': { get: { operationId: 'health', responses: { 200: { description: 'Service status' } } } },
    },
    components: { schemas },
  };
}

async function readJson(req) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 1_000_000) throw Object.assign(new Error('request body too large'), { code: 'invalid_input' });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('request body is not valid JSON'), { code: 'invalid_input' });
  }
}

async function route(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (req.method === 'GET' && url.pathname === '/health') {
    return send(res, 200, { ok: true, provider: PROVIDER.id, endpoints: ENDPOINTS.length });
  }
  if (req.method === 'GET' && url.pathname === '/openapi.json') return send(res, 200, openapi());

  if (req.method === 'POST' && url.pathname === '/v1/run') {
    let body;
    try {
      body = await readJson(req);
    } catch (e) {
      return send(res, 400, { ok: false, error: { code: e.code ?? 'invalid_input', message: e.message } });
    }
    const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!isObject(body)) return send(res, 400, { ok: false, error: { code: 'invalid_input', message: 'request body must be a JSON object' } });
    if (body.input !== undefined && !isObject(body.input)) return send(res, 400, { ok: false, error: { code: 'invalid_input', message: 'input must be a JSON object' } });
    const endpoint = String(body.endpoint ?? '');
    const handler = Object.hasOwn(HANDLERS, endpoint) ? HANDLERS[endpoint] : null;
    if (!handler) return send(res, 404, { ok: false, error: { code: 'unknown_endpoint', message: `no endpoint named ${endpoint || '(empty)'}` } });
    try {
      return send(res, 200, { ok: true, endpoint, data: await handler(body.input ?? {}) });
    } catch (e) {
      const code = e.code ?? 'upstream_error';
      return send(res, STATUS[code] ?? 502, { ok: false, error: { code, message: e.message } });
    }
  }

  send(res, 404, { ok: false, error: { code: 'not_found', message: `no route for ${req.method} ${url.pathname}` } });
}

export const createServer = () => http.createServer((req, res) => {
  route(req, res).catch((e) => send(res, 500, { ok: false, error: { code: 'internal_error', message: e.message } }));
});

if (import.meta.url === `file://${process.argv[1]}`) {
  const raw = process.env.PORT ?? '';
  let port = 8787;
  if (raw !== '') {
    port = Number(raw);
    if (!/^\d+$/.test(raw) || port > 65535) {
      console.error(`invalid PORT ${JSON.stringify(raw)}: must be an integer 0-65535`);
      process.exit(1);
    }
  }
  const server = createServer();
  server.listen(port, () => console.log(`nasdaq free stand-in on http://localhost:${server.address().port}`));
}
