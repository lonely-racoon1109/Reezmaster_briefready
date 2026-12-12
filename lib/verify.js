const { DECISIONS, VAGUE, PRIORITY_ORDER } = require('./config');
const BY_ID = Object.fromEntries(DECISIONS.map((d, i) => [d.id, { ...d, order: i }]));
const TYPES = ['website', 'app', 'visual', 'writing', 'other'];
const STATUS_ORDER = { Confirmed: 0, Unclear: 1, Missing: 2 };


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
function hasVague(value) {
  const text = String(value || '').toLowerCase();

  if (/\b(?:a few|a couple|some|several|handful)\b/i.test(text)) return true;
  if (/\bmvp\s+(?:first|later|scope|version|phase)\b/i.test(text)) return true;

  const words = text.match(/[\p{L}\p{N}-]+/gu) || [];
  return words.some(word => VAGUE.includes(word));
}

const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_PATTERN = new RegExp(
  String.raw`\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:${MON})(?:,?\s+\d{4})?|(?:${MON})\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b`,
  'i'
);

const WD = 'mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?';

const RELATIVE_DATE = new RegExp(
  String.raw`\b(?:(?:next|last|this|coming|upcoming|following)\s+(?:${WD}|week|weekend|month|year|quarter)|today|tonight|tomorrow|tmrw|yesterday|(?:in|within)\s+(?:an?|\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple of)\s+(?:days?|weeks?|months?|hours?)|end\s+of\s+(?:the\s+)?(?:day|week|month|year|quarter)|(?:by|before|until|till)\s+(?:${WD})|eod|kal|parso|aaj)\b`,
  'i'
);

const isRelativeDate = value => RELATIVE_DATE.test(String(value || ''));

const TENTATIVE =
  /\b(?:maybe|might|possibly|probably|perhaps|could|optional|optionally|if we decide|if needed|if possible|not sure|unsure|to be decided|would be nice|would be better|would prefer|ideally|i think|i thought|do not know|don't know|cannot find|can't find|no access|cannot access|can't access)\b/i;

const QUALIFIED_DATE =
  /\b(?:around|about|approximately|approx\.?|roughly|prefer(?:ably)?|ideally|acceptable|tentative(?:ly)?|would be better|much better|would be ideal)\b/i;

const QUALIFIED_BUDGET =
  /\b(?:around|about|approximately|approx\.?|roughly|maybe|possibly|if the result|depending on|up to|maximum of)\b/i;

const FUTURE_SCOPE =
  /\b(?:eventually|future phase|in a later phase|phase\s*[2-9]|later on|for a later release|in the future)\b/i;

const REVISION_RANGE =
  /\b(?:two\s+or\s+three|three\s+or\s+four|\d+\s*(?:-|to|or)\s*\d+|a few|several|multiple)\b/i;

const BUDGET_PATTERN =
  /(?:[₹$€£]\s*[\d,]+(?:\.\d+)?|\b(?:rs\.?|inr|usd)\s*[\d,]+(?:\.\d+)?|\b[\d,]+(?:\.\d+)?\s*(?:inr|usd|eur|gbp|rupees?|rs|dollars?|euros?|pounds?|lakhs?|crore|cr|k)\b)/i;

const COUNT = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;

const COMMITMENT_UNCLEAR =
  /\b(?:i|we|my(?:\s+business)?\s+partner|the client|the developer)\s+(?:can|could|might|may)\s+(?:provide|write|send|supply|share|give|handle|edit|arrange)\b/i;

const DESIGN_REFERENCE_VAGUE =
  /\b(?:big|major|top|leading|international)\s+(?:international\s+)?(?:[a-z]+\s+){0,2}(?:brands?|websites?|companies?|competitors?)\b/i;

const DONE_EXPECTATION_VAGUE =
  /\b(?:ready for (?:actual|real) customers?|better than (?:(?:our|the) )?competitors?|ahead of competitors?)\b/i;

const DESIGN_VAGUE = /\b(?:modern|professional|clean|simple|attractive|beautiful|premium|minimal|minimalist|sleek|colourful|colorful|expensive|fancy)\b/i;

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
  if (id === 'revisions') return COUNT.test(quote) && !/\bunlimited\b/i.test(quote) && !REVISION_RANGE.test(quote);
  if (id === 'structure') {
    return !/\b(?:some|few|several|handful|many|multiple|a couple of)\b/i.test(quote);
  }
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
  [/\b(?:login|log in|accounts?)\b/i, /login|log in|sign|account|register|password/i],
  [/\b(?:final decision[- ]?maker|final decision authority|final approval authority|has final authority|ultimate decision[- ]?maker)\b/i,
    /\b(?:final decision|final approval|final authority|final sign[- ]?off|decision maker|i approve the final)\b/i]
];
const unsupportedClaim = (detail, quote) => CLAIMS.some(([d, q]) => d.test(detail) && !q.test(quote));



// ---------- findings ----------
function leadingContext(source, at, max = 180) {
  const prefix = source.slice(0, at);
  let sentenceStart = 0;
  for (const m of prefix.matchAll(/[.!?\n]/g)) sentenceStart = m.index + 1;
  return prefix.slice(Math.max(sentenceStart, at - max));
}

function addFinding(findings, source, decisionId, detail, quote, status, reason, origin = 'model') {
  const def = BY_ID[decisionId];
  const hit = def && locate(source, quote);
  if (!hit) return false;

  let text = clean(detail) || hit.quote;

  const key = fold(hit.quote).replace(/[^\w\s]/g, '').trim();
  const detailKey = fold(clean(detail));
  
  const duplicate = findings.some(f => {
    if (f.decisionId !== decisionId) return false;

    const existing = fold(f.quote).replace(/[^\w\s]/g, '').trim();

    // Exact duplicate
    if (existing === key) return true;

    // One quote is contained inside the other
    if (existing.includes(key) || key.includes(existing)) return true;

    return false;
  });

  if (duplicate) return false;
  
  let final = status === 'Confirmed' ? 'Confirmed' : 'Unclear';
  let why = clean(reason);
  const context = contextQuote(source, hit.start, 360) || hit.quote;
  const qualifiedText = `${hit.quote} ${context}`;
  const modifierText = `${leadingContext(source, hit.start)} ${hit.quote}`;

  if (final === 'Confirmed') {
    const certaintyText = ['deadline', 'budget'].includes(decisionId) ? qualifiedText : modifierText;
    const structureSoftIntro = decisionId === 'structure' &&
      /^\s*(?:i|we)\s+think\s+(?:we\s+)?need\b/i.test(certaintyText) &&
      !/\b(?:maybe|might|possibly|optional|perhaps|could|later|future)\b/i.test(certaintyText);
    if (TENTATIVE.test(certaintyText) && !structureSoftIntro) {
      final = 'Unclear';
      why = 'The requirement is tentative or optional.';
    }
    else if (
      decisionId === 'domain' &&
      /\b(?:handle|take care of|look after|manage)\s+(?:the\s+)?domain\b/i.test(qualifiedText) &&
      !/\b(?:own|owner|ownership|registrar|account|login|credential|access|bought|purchased|registered)\b/i.test(qualifiedText)
    ) {
      final = 'Unclear';
      why = 'Domain handling is mentioned, but ownership or account access is unspecified.';
    }
    else if (
      ['deliverable', 'structure', 'features', 'design', 'device'].includes(decisionId) &&
      FUTURE_SCOPE.test(modifierText)
    ) {
      final = 'Unclear';
      why = 'This is described as future-phase scope.';
    }
    else if (
      ['responsibilities', 'domain', 'hosting', 'approval'].includes(decisionId) &&
      COMMITMENT_UNCLEAR.test(modifierText)
    ) {
      final = 'Unclear';
      why = 'The requirement is not a firm commitment.';
    }
    else if (
      decisionId === 'deadline' &&
      (isRelativeDate(qualifiedText) || QUALIFIED_DATE.test(qualifiedText))
    ) {
      final = 'Unclear';
      why = 'The date is approximate or not yet agreed.';
      }
      else if (
        decisionId === 'budget' &&
        QUALIFIED_BUDGET.test(qualifiedText)
      ) {
        final = 'Unclear';
        why = 'The amount is approximate or conditional.';
      }
      else if (
        ['design', 'features', 'done'].includes(decisionId) &&
        (
          hasVague(hit.quote) ||
          (decisionId === 'design' && DESIGN_VAGUE.test(hit.quote))
        )
      ) {
        final = 'Unclear';
        why = 'The wording is vague or subjective.';
      }
      else if (decisionId === 'design' && DESIGN_REFERENCE_VAGUE.test(hit.quote)) {
        final = 'Unclear';
        why = 'The reference is too broad to identify a specific visual target.';
      }
      else if (decisionId === 'done' && DONE_EXPECTATION_VAGUE.test(hit.quote)) {
        final = 'Unclear';
        why = 'The completion expectation has no measurable acceptance criteria.';
      }
      else if (!shapeIsSpecific(decisionId, hit.quote)) {
        final = 'Unclear';
        why = SHAPE_REASON[decisionId];
      }
      else if (unsupportedClaim(text, hit.quote)) {
        final = 'Unclear';
        why = 'The summary goes beyond the quoted words.';
      }
    }
  if (final === 'Unclear' && !why) why = 'This needs the client’s answer.';

  findings.push({
    decisionId, label: def.label, priority: def.priority, status: final,
    detail: text, quote: hit.quote, start: hit.start, end: hit.end,
    reason: final === 'Unclear' ? why : '', origin
  });
  return true;
}

// Conservative recall net: add a contextual Unclear fallback only when no
// existing finding covers that exact passage. Never create keyword-only rows.
const NET = [
  ['deadline', DATE_PATTERN, 'A delivery or launch date needs confirmation.', 'Confirm the committed calendar deadline.', true],
  ['budget', BUDGET_PATTERN, 'A possible project budget needs confirmation.', 'Confirm the project budget and currency.'],
  ['structure', /\b(?:pages?|screens?|sections?)\b/i, 'The requested pages, screens or sections need confirmation.', 'Confirm the exact launch pages, screens or sections.'],
  ['device', /\b(?:mobile|desktop|responsive|tablet|android|iphone|ipad|phones?|every device|all devices|device|resolution|every screen)\b/i, 'Device support needs clarification.', 'Confirm which devices and screen sizes are required.'],
  ['revisions', /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:rounds?|sets?)\s+of\s+)?revisions?\b/i, 'The revision policy needs clarification.', 'Confirm the agreed number of revision rounds.'],
  ['approval', /\b(?:approv\w*|final decision[- ]?maker|final approval authority|final sign[- ]?off|final say|final call|sign[- ]?off|give feedback)\b/i, 'An approval or feedback step is mentioned but authority is unclear.', 'Confirm who has final approval authority.'],
  ['design', /\b(?:design|visual style|visual direction|aesthetic|look and feel)\b[^.!?\n]{0,100}\b(?:modern|professional|clean|simple|attractive|beautiful|premium|minimal|minimalist|sleek|colourful|colorful|expensive|fancy)\b|\b(?:modern|professional|clean|simple|attractive|beautiful|premium|minimal|minimalist|sleek|colourful|colorful|expensive|fancy)\b[^.!?\n]{0,100}\b(?:design|visual style|visual direction|aesthetic|look and feel)\b/i,
  'The visual direction is not sufficiently specified.',
  'Clarify the desired visual direction and references.'
],
  ['domain', /\b(?:domain|registrar|domain account|login details|domain credentials)\b/i, 'Domain ownership or access needs clarification.', 'Confirm who controls the domain account and can provide developer access.'],
  ['hosting', /\b(?:hosting|maintenance|post-launch support|server management)\b/i, 'Hosting or maintenance responsibility needs clarification.', 'Confirm who arranges hosting and ongoing maintenance.'],
  ['done', /\b(?:ready for delivery|ready to accept|acceptance criteria|definition of done|before delivery|must work properly|works properly|ready for (?:real|actual) customers?)\b/i, 'A quality or completion expectation lacks measurable criteria.', 'Define the measurable completion criteria.'],
  ['features', /\b(?:easy|intuitive|user[- ]friendly|simple to use|blog|loyalty points?|whatsapp (?:chat|button)|subscriptions?|instagram feed|order tracking|track orders?|reviews?|discount codes?|save favourites?|save favorites?|create accounts?|save addresses)\b/i, 'A feature or usability expectation needs clarification.', 'Confirm which functions are required for launch and which are future scope.'],
  ['deliverable', /\b(?:mobile app|native app|android app|ios app)\b/i, 'An additional application deliverable needs clarification.', 'Confirm whether the app is part of this project or a future phase.'],
  ['responsibilities', /\b(?:product photos?|product images?|product descriptions?|logo|copy|content|assets?)\b/i, 'Responsibility for project content or assets needs clarification.', 'Confirm who will provide, create and prepare each asset.']
];

function contextQuote(source, at, max = 240) {
  let start = 0;
  for (const m of source.slice(0, at).matchAll(/[.!?\n]/g)) start = m.index + 1;
  let end = source.length;
  const tail = source.slice(at).match(/[.!?\n]/);
  if (tail) end = at + tail.index + (/[.!?]/.test(tail[0]) ? 1 : 0);

  let quote = source.slice(start, end).trim();
  if (quote.length <= max) return quote;

  const left = Math.max(start, at - Math.floor(max * 0.45));
  const right = Math.min(end, left + max);
  const space = source.indexOf(' ', left);
  const adjustedStart = space > left && space < right ? space + 1 : left;
  return source.slice(adjustedStart, right).trim();
}

function budgetQuoteForMatch(source, match) {
  let sentenceStart = 0;
  for (const m of source.slice(0, match.index).matchAll(/[.!?;\n]/g)) sentenceStart = m.index + 1;
  const tail = source.slice(match.index + match[0].length);
  const nextStop = tail.search(/[.!?;\n]/);
  const sentenceEnd = nextStop < 0 ? source.length : match.index + match[0].length + nextStop;
  const before = source.slice(sentenceStart, match.index);
  const after = source.slice(match.index + match[0].length, sentenceEnd);
  const cuePattern = /\b(?:previous project cost|last project cost|advertising budget|marketing budget|hourly rate|per hour|ad spend|salary|wages?|project budget|project fee|project cost|overall cost|price range|budget|spend(?:ing)?|can spend)\b/gi;
  const beforeCues = [...before.matchAll(cuePattern)];
  const nearestBefore = beforeCues.at(-1);
  const afterCue = [...after.matchAll(cuePattern)][0];
  const cue = nearestBefore?.[0] || (afterCue && afterCue.index <= 40 ? afterCue[0] : '');
  if (!cue || /\b(?:previous project cost|last project cost|advertising budget|marketing budget|hourly rate|per hour|ad spend|salary|wages?)\b/i.test(cue)) return '';

  if (nearestBefore) {
    const start = sentenceStart + nearestBefore.index;
    return source.slice(start, match.index + match[0].length).trim();
  }
  const end = match.index + match[0].length + afterCue.index + afterCue[0].length;
  return source.slice(match.index, end).trim();
}

function fallbackQuote(source, match, decisionId) {
  const sentence = contextQuote(source, match.index, 500);
  if (!sentence) return '';

  if (decisionId === 'deliverable' && /\b(?:mobile|native|android|ios)\s+app\b/i.test(match[0])) {
    const start = match.index;
    let from = start;
    if (/\ba\s+$/.test(source.slice(Math.max(0, start - 3), start))) from = start - 2;
    const suffix = source.slice(start + match[0].length).match(/^\s+(?:eventually|later|in the future)\b/i);
    const end = start + match[0].length + (suffix ? suffix[0].length : 0);
    return source.slice(from, end).trim();
  }

  if (decisionId === 'features' && /\b(?:easy|fast|quick|intuitive|user[- ]friendly|simple to use)\b/i.test(match[0])) {
    const local = source.slice(Math.max(0, match.index - 100), Math.min(source.length, match.index + 120));
    const phrase = /\b(?:the\s+)?(?:checkout|navigation|user experience|interface)\b[^.!?\n]{0,100}\b(?:easy|fast|quick|intuitive|simple)\b[^.!?\n]*/i.exec(local);
    if (phrase) return phrase[0].replace(/[.!?]+$/, '').trim();
  }

  if (decisionId === 'done' && /\b(?:secure|security|fast|quick|seo[- ]friendly)\b/i.test(match[0])) {
    const start = match.index;
    const tail = source.slice(start);
    const stop = tail.search(/,\s*(?:and\s+)?(?:look|work|display|render)\s+(?:good|well|perfectly|properly)\b|[.!?\n]/i);
    const end = stop >= 0 ? start + stop : Math.min(source.length, start + 180);
    return source.slice(start, end).replace(/[,\s]+$/, '').trim();
  }

  if (decisionId === 'device' && /\b(?:every|all)\s+(?:device|screen)s?\b/i.test(match[0])) {
    const sentenceStart = source.lastIndexOf('.', match.index) + 1;
    const candidate = source.slice(sentenceStart, Math.min(source.length, match.index + match[0].length));
    const phrase = /\b(?:look|work|display|render|function|support)\b[^,.;!?\n]{0,60}\b(?:every|all)\s+(?:device|screen)s?\b/i.exec(candidate);
    if (phrase) return phrase[0].trim();
  }

  if (decisionId === 'design') {
    const styleCluster = /\b(?:really\s+)?premium\s*,\s*modern\s*,\s*super\s+clean\b/i.exec(sentence);
    if (styleCluster) return styleCluster[0];
  }

  return sentence;
}

function findingCoversMatch(source, findings, decisionId, match) {
  const matchStart = match.index;
  const matchEnd = matchStart + match[0].length;
  return findings.some(f => {
    if (f.decisionId !== decisionId || !f.quote) return false;
    const hit = locate(source, f.quote);
    return Boolean(hit && hit.start <= matchStart && hit.end >= matchEnd);
  });
}

function isRelevantSplit(decisionId, part, wholeQuote) {
  // A grouped approval row must not turn payment into evidence of authority.
  if (decisionId === 'approval') return /\b(?:approv\w*|feedback|decision|decide|sign[- ]?off|authority)\b/i.test(part);
  if (decisionId === 'domain') return /\b(?:domain|registrar|account|login|credential|access|password)\b/i.test(part);
  if (decisionId === 'hosting') return /\b(?:hosting|host|maintenance|server|developer|partner|ourselves|we should|do that ourselves)\b/i.test(part) && /\b(?:hosting|host)\b/i.test(wholeQuote);
  if (decisionId === 'design') return /\b(?:design|style|look|colour|color|pink|beige|white|black|gold|modern|professional|clean|premium|minimal)\b/i.test(part);
  if (decisionId === 'responsibilities') {
    return /\b(?:photo|image|logo|description|content|copy|asset|edit|write|wrot|provide|send|supply|create|prepare|upload|draft)\w*\b/i.test(part) ||
      (/\b(?:wrote|writing|draft)\b/i.test(part) && /\b(?:description|content|copy|text)\b/i.test(wholeQuote));
  }
  if (decisionId === 'structure') return /\b(?:page|screen|section|home|about|shop|contact|faq|category)\b/i.test(part) || /\b(?:pages?|screens?|sections?)\b/i.test(wholeQuote);
  return true;
}

function splitModelQuote(decisionId, quote) {
  if (typeof quote !== 'string' || !quote.trim()) return [];
  let parts = [quote.trim()];

  // A separate future mobile app is a future deliverable, not another website
  // feature. Leave its exact phrase for the deliverable fallback below.
  if (decisionId === 'features') {
    parts = parts.flatMap(value => {
      const app = /,?\s*(?:and\s+)?(?:a\s+)?(?:mobile|native|android|ios)\s+app\s+(?:eventually|later|in the future)\b/i.exec(value);
      if (!app) return [value];
      const featurePart = value.slice(0, app.index).replace(/[,\s]+$/, '').trim();
      return featurePart ? [featurePart] : [];
    });
  }

  // Keep a definite list of launch pages separate from an optional trailing item.
  if (decisionId === 'structure') {
    const optionalAt = /,\s*(?:(?:and|or)\s+)?(?:maybe|perhaps|possibly)\b/i.exec(parts[0]);
    if (optionalAt) {
      const value = parts[0];
      parts = [value.slice(0, optionalAt.index).trim(), value.slice(optionalAt.index).replace(/^,\s*/, '').trim()];
    }
  }

  if (decisionId === 'done') {
    parts = parts.flatMap(value => value
      .split(/,\s*(?=(?:and\s+)?(?:products?|orders?|payments?|testing|we should|the site|the website|it should)\b)|(?<=[.!?])\s+(?=[A-Z])/i)
      .map(part => part.trim())
      .filter(Boolean));
  }

  // Split compound responsibility, domain, approval, hosting and design evidence
  // at contrast, clause and sentence boundaries so one uncertain clause does not hide facts.
  if (['responsibilities', 'domain', 'approval', 'hosting', 'design'].includes(decisionId)) {
    const expanded = [];
    for (const value of parts) {
      const chunks = value.split(/;\s*|,\s*(?=(?:but|although|whereas|while)\b)|(?<=[.!?])\s+(?=(?:[A-Z]|I\b|My\b|We\b|The\b))/i)
        .map(x => x.trim()).filter(Boolean);
      expanded.push(...chunks);
    }
    parts = expanded;
  }

  return [...new Set(parts)].filter(part => isRelevantSplit(decisionId, part, quote));
}

function addFlags(source, findings) {
  for (const [id, re, detail, why, deadlineIntent] of NET) {
    // Check coverage per occurrence, not per decision. A single feature finding
    // must not suppress separate quality, device or future-scope evidence.
    const matches = [...source.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`))];
    for (const m of matches) {
      if (findingCoversMatch(source, findings, id, m)) continue;

      const quote = id === 'budget' ? budgetQuoteForMatch(source, m) : fallbackQuote(source, m, id);
      if (!quote) continue;
      if (deadlineIntent && !/\b(?:deadline|by|due|launch|deliver|delivery|finish|complete|completion)\b/i.test(quote)) continue;
      if (id === 'device' && /\b(?:mobile|native|android|ios)\s+app\b/i.test(m[0] + ' ' + quote) && !/\b(?:phones?|mobile devices?|responsive|desktop|tablet|screen sizes?)\b/i.test(quote)) continue;
      if (id === 'done' && /\b(?:checkout|cart|search|navigation)\b/i.test(quote) && /\b(?:easy|fast|quick|intuitive)\b/i.test(quote)) continue;
      if (id === 'done' && /\b(?:phone|mobile|desktop|tablet|device|screen)\b/i.test(quote) && /\bperfectly\b/i.test(quote)) continue;
      if (id === 'features' && !/\b(?:might|may|could|maybe|eventually|later|future|optional|would be great|would be nice|need|must|should|want|require)\b/i.test(quote) && !/\b(?:might|may|could|maybe|eventually|later|future|optional|would be great|would be nice|need|must|should|want|require)\b/i.test(contextQuote(source, m.index, 500))) continue;
      if (id === 'deliverable' && !/\b(?:eventually|later|future|phase|might|maybe|could|want|need|require)\b/i.test(quote)) continue;
      if (id === 'responsibilities' && !/\b(?:i|we|client|partner|developer|you|they)\b/i.test(quote)) continue;

      let findingDetail = detail;
      let findingReason = why;
      if (id === 'features' && /\bcheckout\b/i.test(quote) && /\b(?:easy|fast|quick|intuitive)\b/i.test(quote)) {
        findingDetail = 'Checkout ease and speed are requested but not measurable yet.';
        findingReason = 'The expected checkout experience or speed has not been defined.';
      }
      addFinding(findings, source, id, findingDetail, quote, 'Unclear', findingReason, 'code');
    }
  }
}

const FINAL_AUTHORITY = /\b(?:final decision[- ]?maker|final approval authority|final sign[- ]?off|final authority|final say|final call|make the final decision|make the final call|has the final say|i alone approve|only i approve|we jointly have final approval|we both make the final decision)\b/i;

function flagApprovalAuthority(source, findings) {
  if (FINAL_AUTHORITY.test(source)) return;

  // Payment alone does not establish authority. Preserve it as unresolved
  // evidence rather than treating the payer as the decision-maker.
  const feedbackMatch = /\bfeedback\b/i.exec(source);
  const approvalMatch = /\b(?:approv\w*|sign[- ]?off)\b/i.exec(source);
  const payerMatch = /\b(?:i'?m|i am|we'?re|we are)\s+(?:the one\s+)?paying\b/i.exec(source);
  const match = feedbackMatch || approvalMatch || payerMatch;
  if (!match) return;

  let quote;
  if (feedbackMatch) {
    const sentenceStart = Math.max(
      source.lastIndexOf('.', feedbackMatch.index),
      source.lastIndexOf('!', feedbackMatch.index),
      source.lastIndexOf('?', feedbackMatch.index),
      source.lastIndexOf('\n', feedbackMatch.index)
    ) + 1;
    const tail = source.slice(feedbackMatch.index);
    const contrast = /[,;]\s*(?:but|although|whereas|while)\b/i.exec(tail);
    const sentenceEnd = contrast ? feedbackMatch.index + contrast.index : undefined;
    quote = source.slice(sentenceStart, sentenceEnd).trim();
  } else {
    quote = contextQuote(source, match.index, 240);
  }
  if (!quote) return;

  addFinding(
    findings,
    source,
    'approval',
    'Final decision-making authority for the completed project is not explicitly stated.',
    quote,
    'Unclear',
    'Payment, feedback or a design-approval step does not assign final project authority.',
    'code'
  );
}

function flagKnownConflicts(source, findings) {
  const lower = source.toLowerCase();

  const downgradeWhere = (id, predicate, reason) => {
    for (const f of findings.filter(x => x.decisionId === id && predicate(x))) {
      f.status = 'Unclear';
      f.reason = reason;
    }
  };

  // If stakeholders state competing visual directions, downgrade the preference
  // evidence rather than unrelated design decisions such as an agreed font.
  const designDisagreement =
    /(?:\b(?:i|we)\s+(?:like|prefer|want)\b[^.!?\n]{0,180}\b(?:but|although|while|whereas)\b[^.!?\n]{0,180}\b(?:partner|co-founder|client)\b|\b(?:partner|co-founder|client)\b[^.!?\n]{0,180}\b(?:but|although|while|whereas)\b[^.!?\n]{0,180}\b(?:i|we)\s+(?:like|prefer|want)\b)/i.test(source);
  if (designDisagreement) {
    downgradeWhere(
      'design',
      f => /\b(?:i|we)\s+(?:like|prefer|want)|\b(?:partner|co-founder|client)\b|\b(?:pink|beige|white|black|gold|blue|red|green|yellow|purple|orange)\b/i.test(f.quote),
      'Stakeholders expressed conflicting visual preferences.'
    );
  }

  // Different parties giving opposite hosting instructions leave responsibility unresolved.
  const hostingDisagreement = /\bdeveloper\b/i.test(lower) &&
    /\bpartner\b/i.test(lower) &&
    /\bhosting\b|\bhost(?:ing)?\b/i.test(lower) &&
    /\b(?:arrang|handl|manage|do that ourselves|ourselves)\w*/i.test(lower);
  if (hostingDisagreement) {
    downgradeWhere(
      'hosting',
      f => /\b(?:developer|partner|ourselves|we should|client)\b/i.test(f.quote),
      'The request contains conflicting hosting responsibilities.'
    );
  }

  // Unlimited revisions conflicts with a stated finite round count.
  if (/\bunlimited\b/i.test(lower) &&
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:revision|change)/i.test(lower)) {
    downgradeWhere(
      'revisions',
      f => /\b(?:unlimited|revision|change|round)\b/i.test(f.quote),
      'Unlimited revisions conflict with a stated round limit.'
    );
  }
}

function flagConflictingDeadlines(source, findings) {
  const dates = [...source.matchAll(
    new RegExp(DATE_PATTERN.source, 'gi')
  )];

  if (dates.length < 2) return;

  const conflicts = [];

  for (let i = 0; i < dates.length - 1; i++) {
    for (let j = i + 1; j < dates.length; j++) {
      const first = dates[i];
      const second = dates[j];

      if (fold(first[0]) === fold(second[0])) continue;

      const between = source.slice(
        first.index + first[0].length,
        second.index
      );

      if (/\b(?:or|no wait|instead|rather than|but|at the latest|actually|would be better|much better|prefer(?:ably)?)\b/i.test(between)) {
        conflicts.push(first[0], second[0]);
      }
    }
  }

  if (!conflicts.length) return;

  for (const f of findings) {
    const quote = fold(f.quote);
    if (
      f.decisionId === 'deadline' &&
      conflicts.some(date => quote.includes(fold(date)))
    ) {
      f.status = 'Unclear';
      f.reason = 'Several preferred or flexible launch dates need one agreed commitment.';
    }
  }
}

// ---------- applicability ----------
const WEB_HINT = /\b(?:landing\s?page|web\s?app|e-?commerce|online store|shopify|wordpress|wix|domain|hosting)\b/i;
const LOOK_HINT = /\b(?:design|logo|style|colou?rs?|layout|look)\b/i;

// Only hide a decision when the project type clearly rules it out.
// "other" or an unknown type hides nothing, and mentioned evidence always wins.
function applicable(def, type, source = '') {
  if (!type) return true;

  if (def.applies === 'web')
    return ['website', 'app', 'other'].includes(type) || WEB_HINT.test(source);

  if (def.applies === 'visual')
    return type !== 'writing' || LOOK_HINT.test(source);

  return true;
}

function domainOwnershipKnown(source) {
  return /\b(?:i|we|my company|our company)\s+(?:own|owns|control|controls)\s+(?:the\s+)?domain\b|\bdomain\s+(?:is\s+)?owned by\b|\bdomain account is in\b/i.test(source) || domainAcquiredKnown(source);
}

function domainAcquiredKnown(source) {
  return /\b(?:i|we|our company|my company)\s+(?:already\s+)?(?:bought|purchased|registered|secured)\s+(?:the\s+)?domain\b|\bdomain\s+(?:is\s+)?(?:already\s+)?(?:bought|purchased|registered)\b/i.test(source);
}

function domainDeveloperAccessKnown(source) {
  return /\b(?:give|provide|grant|share)\b[^.!?\n]{0,60}\b(?:developer|freelancer|you)\b[^.!?\n]{0,50}\b(?:access|login|credentials)\b|\b(?:developer|freelancer)\s+(?:already\s+)?(?:has|have|received)\s+(?:access|login|credentials)\b|\bdeveloper access (?:has been )?granted\b/i.test(source);
}

// ---------- questions ----------

function questionsFor(results) {
  return results
    .filter(r => r.status !== 'Confirmed' && r.status !== 'Not applicable')
    .map(result => {
      const decision = BY_ID[result.id];
      const evidence = (result.findings || [])
        .filter(f => f.status === 'Unclear' && f.quote)
        .slice(0, 2)
        .map(f => `You wrote “${f.quote}”`)
        .join(' or ');

      return {
        id: result.id,
        decisionId: result.id,
        priority: decision.priority,
        question: evidence
          ? `${decision.question} ${evidence}`
          : decision.question,
        evidence: (result.findings || [])
          .filter(f => f.status === 'Unclear' && f.quote)
          .slice(0, 2)
          .map(f => f.quote)
      };
    });
}

function removeFragmentedFindings(findings) {
  const kept = [];

  for (const item of findings) {
    const quote = fold(item.quote).trim();

    const duplicateIndex = kept.findIndex(other => {
      if (other.decisionId !== item.decisionId) return false;

      const existing = fold(other.quote).trim();

      // Only remove an exact quotation duplicate.
      return existing === quote;
    });

    if (duplicateIndex === -1) {
      kept.push(item);
      continue;
    }

    // Prefer model evidence over a code-generated duplicate.
    if (
      kept[duplicateIndex].origin === 'code' &&
      item.origin !== 'code'
    ) {
      kept[duplicateIndex] = item;
    }
  }

  return kept;
}


// ---------- main ----------
function verifyAnalysis(source, raw) {
  const projectType = TYPES.includes(raw?.projectType)
  ? raw.projectType
    : null;
  let findings = [];
  let removed = 0;

  for (const it of (Array.isArray(raw?.items) ? raw.items : [])) {
    if (!it || !BY_ID[it.decisionId]) continue;
    const proposedStatus = String(it.status).toLowerCase() === 'confirmed' ? 'Confirmed' : 'Unclear';
    const parts = splitModelQuote(it.decisionId, it.quote);
    const evidenceParts = parts.length ? parts : [it.quote];
    const split = evidenceParts.length !== 1 || evidenceParts[0] !== String(it.quote || '').trim();
    for (const quote of evidenceParts) {
      const detail = split ? clean(quote) : it.detail;
      const ok = addFinding(
        findings, source, it.decisionId, detail, quote,
        proposedStatus, it.reason, split ? 'model-split' : 'model'
      );
      if (!ok) removed++;
    }
  }

  addFlags(source, findings);
  flagApprovalAuthority(source, findings);
  flagKnownConflicts(source, findings);
  flagConflictingDeadlines(source, findings);

  findings = removeFragmentedFindings(findings);

  const results = DECISIONS.map(def => {
    const fs = findings.filter(f => f.decisionId === def.id);
    if (!fs.length && !applicable(def, projectType, source)) return { ...def, status: 'Not applicable', findings: [] };
    let status = !fs.length
      ? 'Missing'
      : fs.every(f => f.status === 'Confirmed')
        ? 'Confirmed'
        : 'Unclear';

    // This category covers both the domain/account and developer access. A
    // purchase or vague "handle the domain" statement alone cannot settle it.
    if (def.id === 'domain' && status === 'Confirmed' &&
        (!domainOwnershipKnown(source) || !domainDeveloperAccessKnown(source))) {
      // Only the category-level status is unresolved. Individual confirmed
      // facts (such as a completed domain purchase) remain Confirmed rows.
      status = 'Unclear';
    }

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