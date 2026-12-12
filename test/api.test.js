const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/analyze');

const call = (method, body) => new Promise(resolve => {
  const res = { status(c) { this.code = c; return this; }, json(o) { resolve({ code: this.code || 200, body: o }); } };
  handler({ method, body }, res);
});

const realFetch = global.fetch;
const modelSays = (content, init = {}) => {
  global.fetch = async () => ({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => init.body ?? { choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }] }
  });
};
test.afterEach(() => { global.fetch = realFetch; delete process.env.GROQ_API_KEY; });

test('demo mode works without an API key and makes no provider request', async () => {
  delete process.env.GROQ_API_KEY;

  global.fetch = async () => {
    throw new Error('Demo mode must not call the provider');
  };

  const { code, body } = await call('POST', { sample: 'bakery' });

  assert.equal(code, 200);
  assert.equal(body.source, 'sample');
  assert.equal(body.readiness.total, 13);
  assert.ok(body.brief.includes('To be confirmed'));
  assert.ok(body.questionsText);
});

test('live analysis without a key is a clear 503, never a result of Missing items', async () => {
  const { code, body } = await call('POST', { request: 'Build me a website with five pages' });
  assert.equal(code, 503);
  assert.equal(body.code, 'NO_API_KEY');
  assert.equal(body.rows, undefined);
});

test('input limits and method', async () => {
  assert.equal((await call('POST', { request: 'short' })).code, 400);
  assert.equal((await call('POST', { request: 'x'.repeat(5001) })).code, 413);
  assert.equal((await call('GET', {})).code, 405);
  assert.equal((await call('POST', { sample: '__proto__', request: 'hi' })).code, 400);
});

test('live path: the model proposes, the checker verifies', async () => {
  process.env.GROQ_API_KEY = 'test-key-not-real';
  modelSays({ projectType: 'website', items: [
    { decisionId: 'deliverable', detail: 'A website', quote: 'website', status: 'confirmed', reason: '' },
    { decisionId: 'design', detail: 'Modern', quote: 'modern', status: 'confirmed', reason: '' },
    { decisionId: 'hosting', detail: 'Hosted on AWS', quote: 'AWS', status: 'confirmed', reason: '' }
  ] });
  const { code, body } = await call('POST', { request: 'I need a modern website for my shop.' });
  assert.equal(code, 200);
  assert.equal(body.source, 'live');
  assert.equal(body.removed, 1);                                   // "AWS" is not in the request
  assert.equal(body.rows.find(r => r.quote === 'modern').status, 'Unclear'); // model said confirmed
  assert.equal(body.rows.find(r => r.decisionId === 'hosting').status, 'Missing');
  assert.equal(body.rows.filter(r => r.status === 'Confirmed').length, 1);
});

test('provider failures are clear errors, never Missing results', async () => {
  process.env.GROQ_API_KEY = 'test-key-not-real';
  const cases = [
    [{ ok: false, status: 429, body: { error: { code: 'rate_limit' } } }, 429, 'QUOTA'],
    [{ ok: false, status: 401, body: {} }, 502, 'AUTH_ERROR'],
    [{ ok: false, status: 500, body: {} }, 502, 'LLM_ERROR'],
    [{ body: { choices: [] } }, 502, 'INVALID_RESPONSE']
  ];
  for (const [init, status, errCode] of cases) {
    modelSays(null, init);
    const { code, body } = await call('POST', { request: 'I need a website for my shop.' });
    assert.equal(code, status, errCode);
    assert.equal(body.code, errCode);
    assert.equal(body.rows, undefined);
  }
  global.fetch = async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'not json {' } }] }) });
  assert.equal((await call('POST', { request: 'I need a website for my shop.' })).body.code, 'INVALID_JSON');
  global.fetch = async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }); };
  const timeout = await call('POST', { request: 'I need a website for my shop.' });
  assert.equal(timeout.code, 504);
  assert.equal(timeout.body.code, 'TIMEOUT');
});

test('the API key goes only in the server-side Authorization header, and no tools are requested', async () => {
  process.env.GROQ_API_KEY = 'secret-key-123';
  let seen;
  global.fetch = async (url, opts) => { seen = { url, opts }; return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"projectType":"website","items":[]}' } }] }) }; };
  const { body } = await call('POST', { request: 'I need a website for my shop.' });
  assert.equal(seen.opts.headers.Authorization, 'Bearer secret-key-123');
  assert.equal(JSON.stringify(body).includes('secret-key-123'), false);
  const sent = JSON.parse(seen.opts.body);
  assert.equal(sent.tools, undefined);
  assert.equal(sent.temperature, 0);
});
