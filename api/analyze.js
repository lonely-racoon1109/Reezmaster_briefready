const { buildPrompt } = require('../lib/prompt');
const { analyzeWithGroq } = require('../lib/llm');
const { verifyAnalysis } = require('../lib/verify');
const { buildBrief, buildQuestions } = require('../lib/brief');
const SAMPLES = require('../lib/samples');
const { MIN_CHARS, MAX_CHARS } = require('../lib/config');

const HTTP = { QUOTA: 429, NO_API_KEY: 503, TIMEOUT: 504 };
const KNOWN = new Set(['QUOTA', 'NO_API_KEY', 'AUTH_ERROR', 'LLM_ERROR', 'INVALID_RESPONSE', 'INVALID_JSON', 'TIMEOUT']);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const id = typeof body.sample === 'string' && Object.hasOwn(SAMPLES, body.sample) ? body.sample : null;
  const sample = id ? SAMPLES[id] : null;
  const request = sample ? sample.request : typeof body.request === 'string' ? body.request.trim() : '';

  if (!sample) {
    if (request.length < MIN_CHARS) {
      return res.status(400).json({ error: `Paste a little more detail (at least ${MIN_CHARS} characters).`, code: 'TOO_SHORT' });
    }
    if (request.length > MAX_CHARS) {
      return res.status(413).json({ error: 'Request is too long. Please keep it under 5,000 characters.', code: 'TOO_LONG' });
    }
  }

  try {
    const raw = sample ? sample.raw : await analyzeWithGroq(buildPrompt(request));
    const analysis = verifyAnalysis(request, raw);
    return res.status(200).json({
      ...analysis,
      request,
      brief: buildBrief(analysis),
      questionsText: buildQuestions(analysis),
      source: sample ? 'sample' : 'live'
    });
  } catch (e) {
    console.error('Analysis failed:', {
      code: e.code,
      name: e.name,
      message: e.message
    });

    const code = KNOWN.has(e.code) ? e.code : 'ANALYSIS_ERROR';

    return res.status(HTTP[code] || 502).json({
      error: KNOWN.has(e.code) ? e.message : 'Analysis failed. Please retry.',
      code
    });
  }
};
