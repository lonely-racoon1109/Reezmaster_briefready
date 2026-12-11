const { DECISIONS, VAGUE, PRIORITY_ORDER } = require('./config');

// Principle: the model proposes, this file verifies.
// Code may remove or downgrade a finding. It never creates a Confirmed one.

const BY_ID = Object.fromEntries(DECISIONS.map((d, i) => [d.id, { ...d, order: i }]));
const TYPES = ['website', 'app', 'visual', 'writing', 'other'];
const STATUS_ORDER = { Confirmed: 0, Unclear: 1, Missing: 2 };

// ---------- quotes ----------
// Matching ignores letter case, curly vs straight quotes, and runs of whitespace or line breaks.
// `start`/`end` map every normalised character back to its position in the original text,
// so highlights always cut the original wording, never the model's copy.
const foldChar = ch => ch.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').toLowerCase();

function index(source) {
  let norm = '';
  const start = [], end = [];
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      if (norm.endsWith(' ')) end[end.length - 1] = i + 1;
      else if (norm) { norm += ' '; start.push(i); end.push(i + 1); }
      continue;
    }
    for (const c of foldChar(ch)) { norm += c; start.push(i); end.push(i + 1); }
  }
  if (norm.endsWith(' ')) { norm = norm.slice(0, -1); start.pop(); end.pop(); }
  return { norm, start, end };
}
const fold = s => index(String(s)).norm;

const isWordChar = ch => /[\p{L}\p{N}_]/u.test(ch || '');

// A quote must sit on word edges, so "site" cannot be "found" inside "website".
function locate(source, quote) {
  const q = typeof quote === 'string' ? quote.trim() : '';
  const needle = fold(q);
  if (!needle) return null;
  const idx = index(source);
  let i = idx.norm.indexOf(needle);
  while (i >= 0) {
    const s = idx.start[i], e = idx.end[i + needle.length - 1];
    const startsOnEdge = !isWordChar(source[s]) || !isWordChar(source[s - 1]);
    const endsOnEdge = !isWordChar(source[e - 1]) || !isWordChar(source[e]);
    if (startsOnEdge && endsOnEdge) return { start: s, end: e, quote: source.slice(s, e) };
    i = idx.norm.indexOf(needle, i + 1);
  }
  return null;
}
const includesQuote = (source, quote) => locate(source, quote) !== null;
const clean = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 200);

// ---------- wording and shape checks ----------
const hasVague = value => (String(value || '').toLowerCase().match(/[a-z]+/g) || []).some(w => VAGUE.includes(w));

const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_PATTERN = new RegExp(
  `\\b(?:\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MON})(?:,?\\s+\\d{4})?|(?:${MON})\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)\\b`,
  'i'
);
const WD = 'mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?';
// Dates that depend on when the message was written. Never resolved by this app.
const RELATIVE_DATE = new RegExp(
  `\\b(?:(?:next|last|this|coming|upcoming|following)\\s+(?:${WD}|week|weekend|month|year|quarter)|today|tonight|tomorrow|tmrw|yesterday|(?:in|within)\\s+(?:an?|\\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple of)\\s+(?:days?|weeks?|months?|hours?)|end\\s+of\\s+(?:the\\s+)?(?:day|week|month|year|quarter)|(?:by|before|until|till)\\s+(?:${WD})|eod|kal|parso|aaj)\\b`,
  'i'
);
const isRelativeDate = value => RELATIVE_DATE.test(String(value || ''));
const BUDGET_PATTERN =
  /(?:[₹$€£]\s*\d[\d,]*(?:\.\d+)?|\b(?:rs\.?|inr|usd)\s*\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:inr|usd|eur|gbp|rupees?|rs|dollars?|euros?|pounds?|lakhs?|crore|cr|k)\b)/i;
const COUNT = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;

const SHAPE_REASON = {
  deadline: 'No specific calendar date was given.',
  budget: 'No numeric amount was given.',
  revisions: 'No clear number of revision rounds was given.',
  structure: 'No page count or named list of pages was given.'
};

// The evidence must be in the client's words, so only the quote is tested.
function shapeIsSpecific(id, quote) {
  if (id === 'deadline') return DATE_PATTERN.test(quote);
  if (id === 'budget') return BUDGET_PATTERN.test(quote);
  if (id === 'revisions') return COUNT.test(quote) && !/\bunlimited\b/i.test(quote);
  if (id === 'structure') return COUNT.test(quote) || /,|\band\b/i.test(quote);
  return true;
}

// The model's summary must not add topics the quoted words do not mention.
const CLAIMS = [
  [/\b(?:mobile|responsive|phone)\b/i, /mobile|responsive|phone|android|ios|device|screen|tablet|desktop/i],
  [/\bdesktop\b/i, /desktop|computer|laptop|\bpc\b|device|screen/i],
  [/\be-?mail\b/i, /e-?mail|confirmation|newsletter/i],
  [/\bpay(?:ment|ments)?\b/i, /pay|checkout|card|upi|stripe|razorpay|billing/i],
  [/\bdomain\b/i, /domain|url|\.com/i],
  [/\bhosting\b/i, /host|server|deploy/i],
  [/\b(?:login|log in|accounts?)\b/i, /login|log in|sign|account|register|password/i]
];
const unsupportedClaim = (detail, quote) => CLAIMS.some(([d, q]) => d.test(detail) && !q.test(quote));

function describeDesign(quote, fallback) {
  const styles = ['modern', 'professional', 'clean', 'simple', 'attractive', 'beautiful', 'premium', 'minimal', 'minimalist', 'sleek'];
  const words = quote.toLowerCase().match(/[a-z]+/g) || [];
  const found = styles.filter(w => words.includes(w));
  return found.length ? `Requested visual style: ${found.join(', ')}.` : fallback;
}

// ---------- findings ----------
function addFinding(findings, source, decisionId, detail, quote, status, reason, origin = 'model') {
  const def = BY_ID[decisionId];
  const hit = def && locate(source, quote);
  if (!hit) return false;

  let text = clean(detail) || hit.quote;
  if (decisionId === 'design') text = describeDesign(hit.quote, text);

  const key = fold(hit.quote);
  if (findings.some(f => f.decisionId === decisionId && fold(f.quote) === key)) return false;

  let final = status === 'Confirmed' ? 'Confirmed' : 'Unclear';
  let why = clean(reason);

  if (final === 'Confirmed') {
    if (hasVague(hit.quote)) { final = 'Unclear'; why = 'The wording is vague or subjective.'; }
    else if (decisionId === 'deadline' && isRelativeDate(hit.quote)) { final = 'Unclear'; why = 'Relative date: it depends on when the message was sent. Ask for an exact date.'; }
    else if (!shapeIsSpecific(decisionId, hit.quote)) { final = 'Unclear'; why = SHAPE_REASON[decisionId]; }
    else if (unsupportedClaim(text, hit.quote)) { final = 'Unclear'; why = 'The summary goes beyond the quoted words.'; }
  }
  if (final === 'Unclear' && !why) why = 'This needs the client’s answer.';

  findings.push({
    decisionId, label: def.label, priority: def.priority, status: final,
    detail: text, quote: hit.quote, start: hit.start, end: hit.end,
    reason: final === 'Unclear' ? why : '', origin
  });
  return true;
}

// Recall net: if the model said nothing about a decision but the text clearly
// mentions it, flag it as Unclear so the freelancer asks. It never confirms.
const NET = [
  ['deadline', DATE_PATTERN, 'A date appears in the request. Confirm whether it is the deadline.'],
  ['budget', BUDGET_PATTERN, 'An amount appears in the request. Confirm whether it is the budget.'],
  ['device', /\b(?:mobile|desktop|responsive|tablet|android|iphone|ipad)\b/i, 'Devices are mentioned. Confirm which must be supported.'],
  ['revisions', /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:rounds?|sets?)\s+of\s+)?revisions?\b/i, 'Revisions are mentioned. Confirm the number of rounds.'],
  ['approval', /\bapprov\w*/i, 'Approval is mentioned. Confirm who signs off.'],
  ['domain', /\bdomain\b/i, 'The domain is mentioned. Confirm who owns it and provides access.'],
  ['hosting', /\b(?:hosting|maintenance|post-launch support)\b/i, 'Hosting or maintenance is mentioned. Confirm who handles it.'],
  ['design', /\b(?:modern|professional|clean|simple|attractive|beautiful|premium|minimal|minimalist|sleek)\b/i, 'Style wording is vague. Ask for examples or references.'],
  ['done', /\b(?:ready for delivery|ready to accept|acceptance criteria|definition of done|before delivery|must work properly|works properly)\b/i, 'Completion or acceptance requirements are mentioned. Clarify the exact criteria.'],
];

function addFlags(source, findings) {
  for (const [id, re, why] of NET) {
    if (findings.some(f => f.decisionId === id)) continue;
    const m = source.match(re);
    if (m) addFinding(findings, source, id, `Mentioned in the request: ${m[0]}`, m[0], 'Unclear', why, 'code');
  }
}

// ---------- applicability ----------
const WEB_HINT = /\b(?:landing\s?page|web\s?app|e-?commerce|online store|shopify|wordpress|wix|domain|hosting)\b/i;
const LOOK_HINT = /\b(?:design|logo|style|colou?rs?|layout|look)\b/i;

// Only hide a decision when the project type clearly rules it out.
// "other" or an unknown type hides nothing, and mentioned evidence always wins.
function applicable(def, type, source = '') {
  if (!type) return true;
  if (def.applies === 'web') return ['website', 'app', 'other'].includes(type) || WEB_HINT.test(source);
  if (def.applies === 'visual') return type !== 'writing' || LOOK_HINT.test(source);
  return true;
}

// ---------- questions ----------
const FOLLOW_UP = {
  domain: 'Who will manage the domain account and give the developer access?',
  hosting: 'Who will handle ongoing maintenance and support after launch?'
};

function questionsFor(results) {
  const out = [];
  for (const r of results) {
    const unclear = r.findings.filter(f => f.status === 'Unclear');
    if (r.status === 'Confirmed' && !unclear.length) continue;

    let q = FOLLOW_UP[r.id] && unclear.length
      ? FOLLOW_UP[r.id]
      : r.question;
    let datesGiven = false;
    if (r.id === 'deadline') {
      const dates = [...new Set(unclear.flatMap(f => f.quote.match(new RegExp(DATE_PATTERN.source, 'gi')) || []))];
      if (dates.length > 1) { q = `Which of these dates is the final agreed deadline: ${dates.join(' or ')}?`; datesGiven = true; }
    }
    // Point at the client's own words so the question can be pasted straight into the chat.
    const said = [...new Set(unclear.filter(f => f.origin !== 'code').map(f => f.quote))].slice(0, 3);
    if (said.length && !datesGiven) q = `You wrote ${said.map(w => `\u201c${w}\u201d`).join(' and ')}. ${q}`;
    out.push({ id: r.id, priority: r.priority, question: q });
  }
  return out.sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9));
}

// ---------- main ----------
function verifyAnalysis(source, raw) {
  const projectType = TYPES.includes(raw?.projectType) ? raw.projectType : null;
  const findings = [];
  let removed = 0;

  for (const it of (Array.isArray(raw?.items) ? raw.items.slice(0, 60) : [])) {
    if (!it || !BY_ID[it.decisionId]) continue;
    const ok = addFinding(
      findings, source, it.decisionId, it.detail, it.quote,
      String(it.status).toLowerCase() === 'confirmed' ? 'Confirmed' : 'Unclear', it.reason
    );
    if (!ok && !locate(source, it.quote)) removed++; // quote not found in the request
  }

  addFlags(source, findings);

  // Two different dates cannot both be the deadline.
  const dated = findings.filter(f => f.decisionId === 'deadline' && f.status === 'Confirmed');
  const distinct = new Set(dated.map(f => (f.quote.match(DATE_PATTERN) || [''])[0].toLowerCase().replace(/\s+/g, ' ')));
  if (distinct.size > 1) {
    dated.forEach(f => { f.status = 'Unclear'; f.reason = 'More than one date is given. Confirm which is final.'; });
  }

  const results = DECISIONS.map(def => {
    const fs = findings.filter(f => f.decisionId === def.id);
    if (!fs.length && !applicable(def, projectType, source)) return { ...def, status: 'Not applicable', findings: [] };
    const status = !fs.length
    ? 'Missing'
    : fs.every(f => f.status === 'Confirmed')
      ? 'Confirmed'
      : 'Unclear';
        return { ...def, status, findings: fs };
      });
  const live = results.filter(r => r.status !== 'Not applicable');

  const rows = [];
  for (const r of live) {
    if (!r.findings.length) {
      rows.push({ decisionId: r.id, label: r.label, priority: r.priority, status: 'Missing',
        detail: 'Not mentioned in the request.', quote: '', reason: '', origin: 'none' });
    }
    rows.push(...r.findings);
  }
  rows.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || BY_ID[a.decisionId].order - BY_ID[b.decisionId].order);
  rows.forEach((r, i) => { r.id = 'r' + i; });

  const settled = live.filter(r => r.status === 'Confirmed').length;

  return {
    projectType: projectType || 'unknown',
    rows,
    results: live,
    notApplicable: results.filter(r => r.status === 'Not applicable').map(r => r.id),
    quotesFound: new Set(rows.filter(r => r.quote).map(r => fold(r.quote))).size,
    removed,
    readiness: {
      settled,
      total: live.length,
      percent: live.length ? Math.round((settled / live.length) * 100) : 0,
      ready: live.filter(r => r.priority === 'High').every(r => r.status === 'Confirmed')
    },
    questions: questionsFor(live)
  };
}

module.exports = { verifyAnalysis, includesQuote, hasVague, isRelativeDate, shapeIsSpecific, DATE_PATTERN, BUDGET_PATTERN };
