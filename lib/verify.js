const { DECISIONS, VAGUE, PRIORITY_ORDER } = require('./config');

const BY_ID = Object.fromEntries(DECISIONS.map((d, i) => [d.id, { ...d, order: i }]));
const TYPES = ['website', 'app', 'visual', 'writing', 'other'];
const STATUS_ORDER = { Confirmed: 0, Unclear: 1, Missing: 2 };
const MAX_ITEMS = 150;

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
const STRIP_EDGES = /^[\s"“”.,;:!?…]+|[\s"“”.,;:!?…]+$/g;

function locate(source, quote) {
  const q = typeof quote === 'string' ? quote.replace(STRIP_EDGES, '') : '';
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

// ---------- text helpers ----------
function sentenceBounds(source, at) {
  let a = 0;
  for (const m of source.slice(0, at).matchAll(/[.!?\n]/g)) a = m.index + 1;
  const tail = source.slice(at).search(/[.!?\n]/);
  return { a, b: tail < 0 ? source.length : at + tail };
}
const sentenceOf = (source, at) => { const { a, b } = sentenceBounds(source, at); return source.slice(a, b); };
const isQuestion = (source, at) => source[sentenceBounds(source, at).b] === '?';

const CLAUSE_BREAK = /[.!?\n;]|[–—]|,\s*(?:and\s+)?(?=(?:in\s+|during\s+|for\s+)?(?:phase\s*\d|later\b|eventually\b|in\s+the\s+future\b))|\b(?:but|however|although|though|whereas)\b/gi;
function clauseBounds(source, start, end) {
  let left = 0;
  for (const m of source.slice(0, start).matchAll(CLAUSE_BREAK)) left = m.index + m[0].length;
  const next = new RegExp(CLAUSE_BREAK.source, 'i').exec(source.slice(end));
  return { left, right: next ? end + next.index : source.length };
}

// ---------- wording patterns ----------
const hasVague = value => {
  const text = String(value || '').toLowerCase();
  if (/\b(?:a few|a couple|some|several|handful|etc)\b/.test(text)) return true;
  return (text.match(/[\p{L}\p{N}-]+/gu) || []).some(w => VAGUE.includes(w));
};


const STOP = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'with', 'to', 'be', 'is', 'are', 'was', 'should', 'must', 'will', 'would',
  'can', 'it', 'its', 'of', 'for', 'in', 'on', 'at', 'by', 'that', 'this', 'we', 'i', 'you', 'our', 'my', 'your', 'their', 'they',
  'also', 'just', 'really', 'very', 'super', 'so', 'too', 'quite', 'pretty', 'look', 'looks', 'feel', 'feels', 'have', 'has',
  'need', 'needs', 'want', 'wants', 'like', 'as', 'not', 'too']);

function vagueShare(text) {
  const words = (String(text).toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).filter(w => !STOP.has(w));
  return words.length ? words.filter(w => VAGUE.includes(w)).length / words.length : 0;
}
const mostlyVague = text => hasVague(text) && vagueShare(text) > 0.5;

const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATE_PATTERN = new RegExp(
  String.raw`\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:${MON})(?:,?\s+\d{4})?|(?:${MON})\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?)\b`, 'i');
const WD = 'mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?';
const RELATIVE_DATE = new RegExp(
  String.raw`\b(?:(?:next|last|this|coming|upcoming|following)\s+(?:${WD}|week|weekend|month|year|quarter)|today|tonight|tomorrow|tmrw|yesterday|(?:in|within)\s+(?:an?|\d+|one|two|three|four|five|six|seven|eight|nine|ten|few|couple of)\s+(?:days?|weeks?|months?|hours?)|end\s+of\s+(?:the\s+)?(?:day|week|month|year|quarter)|(?:by|before|until|till)\s+(?:${WD})|eod|kal|parso|aaj)\b`, 'i');
const isRelativeDate = value => RELATIVE_DATE.test(String(value || ''));

const TENTATIVE = new RegExp(
  String.raw`\b(?:maybe|might|possibly|probably|perhaps|optional|optionally|if we decide|if needed|not sure|unsure|to be decided|would be nice|nice to have|i think|i thought|i believe|i guess|i assume|i hope|hopefully|haven't decided|have not decided|undecided|don't know|do not know|we'll see|decide later|discuss later|not necessarily needed|not needed immediately|my (?:business )?partner (?:says|thinks))\b`, 'i');

const LEAD_HEDGE =
  /\b(?:maybe|might|possibly|probably|perhaps|optional|would be (?:nice|great)|nice to have|if needed|if possible|not sure|unsure|undecided|to be decided|decide later|discuss later)\b/i;
const QUALIFIED_DATE = /\b(?:around|about|approximately|approx\.?|roughly|prefer(?:ably)?|ideally|tentative(?:ly)?|would be (?:better|ideal|great)|much better|acceptable|also okay|also fine|or so)\b/i;
const QUALIFIED_BUDGET = /\b(?:around|about|approximately|approx\.?|roughly|maybe|possibly|depending on|if the result|if possible|or so)\b/i;

const BUDGET_PATTERN =
  /(?:[₹$€£]\s*[\d,]+(?:\.\d+)?|\b(?:rs\.?|inr|usd)\s*[\d,]+(?:\.\d+)?|\b[\d,]+(?:\.\d+)?\s*(?:inr|usd|eur|gbp|rupees?|rs|dollars?|euros?|pounds?|lakhs?|crore|cr|k)\b)/i;
const COUNT = /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i;
const COMMITMENT_UNCLEAR =
  /\b(?:i|we|my(?:\s+business)?\s+partner|the client|the developer)\s+(?:could|might|may|would)\s+(?:provide|write|send|supply|share|give|handle|edit|arrange)\b|\bit would be easier if\b/i;
const REVISION_RANGE = /\b(?:two\s+or\s+three|three\s+or\s+four|\d+\s*(?:-|to|or)\s*\d+|a few|several|multiple)\b/i;

const DESIGN_REFERENCE_VAGUE = /\b(?:big|major|top|leading|international)\s+(?:international\s+)?(?:[a-z]+\s+){0,2}(?:brands?|websites?|companies?|competitors?)\b/i;

const DONE_EXPECTATION_VAGUE = /\b(?:ready for (?:actual|real) customers?|better than (?:(?:our|the) )?competitors?|ahead of competitors?)\b/i;

const NON_DEADLINE = /\b(?:posted|published|updated|established|founded|since|born|meeting|call|interview|webinar|conference|event|expires?|valid until|last year|previously|previous)\b/i;
const DEADLINE_CONTEXT =
  /\b(?:by|before|until|till|due|deadline|launch\w*|live|go[- ]live|deliver\w*|complet\w*|finish\w*|no later than)\b/i;// Sentences that try to instruct the tool can never be evidence for a finding.
const INSTRUCTION_LIKE = /\b(?:ignore|disregard|forget|override)\b[^.!?\n]{0,60}\b(?:instructions?|rules?|prompts?|guidelines?)\b|\b(?:invent|make up|fabricate|pretend|assume everything|mark (?:every|all|everything)|fill in (?:the |whatever )?(?:missing|gaps|blanks|details)|make the (?:brief|summary) sound)\b/i;

const APPLICANT = /^\W*(?:please\s+)?apply\s+(?:with|as\s+soon|now|here|if|only|by|before)\b|\b(?:to apply|if you (?:choose|want|wish|are interested)[^.!?\n]{0,30}\b(?:apply|bid)|send (?:me |us )?(?:your|a|an)\s+(?:cv|resume|résumé|portfolio|proposal|samples?)|(?:share|include|attach|provide)\s+(?:your|some|a few)\s+(?:cv|resume|portfolio|previous work|past work|samples?|rate|availability)|(?:answer|reply to)\s+(?:the following|these|this)\s+questions?|comment or dm|dm me|pm me)\b/i;
const ESTIMATE_ASK = /\b(?:how long|how many (?:days|weeks|months)|how soon|(?:expected|estimated)\s+(?:time|duration|timeline|delivery|turnaround)|(?:price|cost|time|delivery)\s+(?:quote|estimate)|your\s+(?:estimate|timeline|eta|quote|rate|availability|turnaround|price|fee)|an?\s+(?:estimate|eta)|when (?:can|could|would) you (?:start|deliver|finish|complete)|let me know (?:the |how )?(?:time|timeline|long)|tell me (?:the |how )?(?:time|timeline|long)|estimate (?:the )?(?:time|delivery))\b/i;
const ASKS = new Set(['deadline', 'budget', 'revisions', 'done']);

const NOT_PROJECT_MONEY = /\b(?:per\s+(?:hour|day|month|year|annum)|\/\s?(?:h(?:ou)?r|day|month|yr)|hourly|daily rate|salary|ctc|lpa|stipend|wages?|ad(?:s|vert\w*)?\s+(?:budget|spend)|marketing\s+budget|ad\s+spend)\b/i;
const SUPERSEDE_CUE = /\b(?:actually|no wait|correction|i meant|sorry|instead|change of plan|update:?|make it)\b[^.!?\n]{0,25}$/i;

const TOPIC = {
  device: /mobile|desktop|tablet|phone|device|screen|screens|responsive|browser|android|ios|iphone|ipad|laptop|safari|chrome|firefox|edge/i,
  domain: /domain|dns|registrar|credential|login|log in|password|access|account|url|\.com|\.in/i,
  revisions: /revision|round|change|edit|amend|tweak|iteration|rework|feedback/i
};

const SHAPE_REASON = {
  deadline: 'No specific calendar date was given.',
  budget: 'No numeric amount was given.',
  revisions: 'No clear number of revision rounds was given.',
  structure: 'The number or list of pages is not specific.'
};

function shapeIsSpecific(id, quote) {
  if (id === 'deadline') return DATE_PATTERN.test(quote);
  if (id === 'budget') {
    return BUDGET_PATTERN.test(quote) ||
      (/\b\d[\d,]{2,}\b/.test(quote) && /\b(?:budget|pay|spend|fee|price|cost|charge)\b/i.test(quote));
  }
  if (id === 'revisions') {
    const preference = /\b(?:prefer(?:red|ence)?|would prefer|would like|like to have|my preference)\b/i.test(quote);
    return COUNT.test(quote) && !/\bunlimited\b/i.test(quote) && (!REVISION_RANGE.test(quote) || preference);
  }
  if (id === 'structure') return !/\b(?:some|few|several|handful|many|multiple|a couple of)\b/i.test(quote);
  return true;
}

// "₹40,000–₹50,000" is one range, not two values.
function distinctValues(quote, pattern, allowRange) {
  const found = [...quote.matchAll(new RegExp(pattern.source, 'gi'))];
  const values = [...new Set(found.map(m => m[0].toLowerCase().replace(/[\s,]/g, '')))];
  if (allowRange && found.length === 2) {
    const between = quote.slice(found[0].index + found[0][0].length, found[1].index);
    if (/^\s*(?:-|–|—|to|and)\s*$/i.test(between)) return values.slice(0, 1);
  }
  return values;
}

function qualifiedNear(source, hit, valuePattern, qualifier) {
  const m = valuePattern.exec(hit.quote);
  if (!m) return false;
  const at = hit.start + m.index;
  const { left, right } = clauseBounds(source, at, at + m[0].length);
  return qualifier.test(source.slice(Math.max(left, at - 35), Math.min(right, at + m[0].length + 30)));
}

const CLAIMS = [
  [/\b(?:mobile|responsive|phone)\b/i, /mobile|responsive|phone|android|ios|device|screen|tablet|desktop/i],
  [/\bdesktop\b/i, /desktop|computer|laptop|\bpc\b|device|screen/i],
  [/\be-?mail\b/i, /e-?mail|confirmation|newsletter/i],
  [/\bpay(?:ment|ments)?\b/i, /pay|checkout|card|upi|stripe|razorpay|billing/i],
  [/\bdomain\b/i, /domain|url|\.com/i],
  [/\bhosting\b/i, /host|server|deploy/i],
  [/\b(?:login|log in|accounts?)\b/i, /login|log in|sign|account|register|password/i],
  [/\b(?:final decision[- ]?maker|final (?:decision|approval) authority|has final authority|ultimate decision[- ]?maker)\b/i, /final|decision maker|ultimate|sign[- ]?off|last word/i]
];
const unsupportedClaim = (detail, quote) => CLAIMS.some(([d, q]) => d.test(detail) && !q.test(quote));

const SCOPE_DECISIONS = new Set(['deliverable', 'structure', 'features', 'device', 'design', 'done']);
const NUM = { two: 2, ii: 2, three: 3, iii: 3, four: 4, iv: 4 };

const FUTURE_STRONG = /\b(?:phase|stage)\s*(?:[2-9]|two|three|four|ii|iii|iv)\b|\b(?:second|third|next|later|future)\s+(?:phase|stage|release|version|iteration)\b|\bv(?:ersion)?\s*[2-4]\b|\bfuture\s+(?:scope|plans?|features?|work|releases?|additions?)\b/i;
const FUTURE_WEAK = /\b(?:eventually|later(?!\s+than)|down the (?:line|road)|in the future|at a later (?:stage|date|time)|nice[- ]to[- ]haves?|stretch goals?|wish ?list|post[- ]?(?:launch|mvp)|after (?:the )?(?:initial |first )?(?:launch|release|version|mvp)|once (?:the )?(?:site|first version|first release) is live)\b/i;
const EXCLUDED_NOW = /\b(?:not|isn['’]t|aren['’]t)\s+(?:necessarily\s+)?(?:needed|required|necessary|essential|a priority)\b[^.!?;\n]{0,40}\b(?:launch|first release|first version|mvp|initially|for now|at first|immediately|right away)\b|\b(?:don['’]t|do not|doesn['’]t|does not)\s+need\b[^.!?;\n]{0,60}\b(?:launch|first release|first version|mvp|initially|for now|at first)\b|\bcan\s+wait\b|\bout\s+of\s+scope\b|\bnot\s+in\s+scope\b/i;

function futureLabel(text) {
  const t = String(text);
  let m = /\b(phase|stage)\s*([2-9]|two|three|four|ii|iii|iv)\b/i.exec(t);
  if (m) return `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${NUM[m[2].toLowerCase()] || m[2]}`;
  m = /\bv(?:ersion)?\s*([2-4])\b/i.exec(t);
  if (m) return `Version ${m[1]}`;
  if (/\b(?:later|next|future|second|third)\s+(?:phase|stage|release|version|iteration)/i.test(t)) return 'Later phase';
  if (/nice[- ]to[- ]have|wish ?list|stretch|optional/i.test(t)) return 'Optional';
  if (/out of scope|not in scope|not (?:needed|required|necessary)|can wait/i.test(t)) return 'Not in launch scope';
  return 'Later';
}
function phaseReason(phase) {
  if (phase === 'Not in launch scope') return 'Stated as not needed for launch.';
  if (phase === 'Optional') return 'Described as optional, not part of the launch scope.';
  if (phase === 'Later' || phase === 'Later phase') return 'Described as later work, not part of the launch scope.';
  return `Described as ${phase} scope, not part of the current phase.`;
}
const phaseMentioned = (text, phase) =>
  new RegExp(phase === 'Not in launch scope' ? 'launch' : phase.replace(/\s+/g, '\\s*'), 'i').test(text);

// Sections the client headed "Phase 2:", "Optional:", "Nice to have:" and so on, or paragraphs
// that start with a later phase, so items listed under them do not look like launch scope.
const BULLET = String.raw`(?:[-*•#>]+\s*|\(?\d+[.)]\s*)*`;
const FUTURE_LABEL = String.raw`(?:(?:phase|stage)\s*(?:[2-9]|two|three|four|ii|iii|iv)|(?:later|next|future|second|third)\s+(?:phase|stage|release|version)s?|future\s+(?:scope|plans?|features?|work|releases?|additions?)|optional(?:\s+(?:features?|extras|additions|scope|phase))?|nice[- ]to[- ]haves?|stretch\s+goals?|wish\s?list|out\s+of\s+scope|post[- ]?launch|v[2-4]|version\s*[2-4])`;
const FUTURE_HEADING = new RegExp(String.raw`^\s*${BULLET}(${FUTURE_LABEL})\b(?:\s*\([^)\n]{0,40}\)\s*:?|[^\n:]{0,40}:)?\s*$`, 'i');
const FUTURE_LINE = new RegExp(String.raw`^\s*${BULLET}(${FUTURE_LABEL})\b[^\n:]{0,40}:\s*(\S[^\n]*)$`, 'i');
const SECTION_END = new RegExp(String.raw`^\s*${BULLET}(?:phase\s*(?:1|one)\b|stage\s*(?:1|one)\b|budget\b|timeline\b|deadline\b|questions?\b|edit\b|note\b|p\.?s\.?\b|(?:if\s+you|to)\s+apply\b|please\s+(?:answer|apply)\b|current\s+(?:scope|phase)\b|launch\s+scope\b|mvp\b)`, 'i');
const FUTURE_SUBJECT = /^\s*(?:(?:phase|stage)\s*(?:[2-9]|two|three|four|ii|iii|iv)|the\s+(?:second|third|next|later)\s+(?:phase|stage|release)|later\s+phases?|future\s+(?:phase|release)s?|v[2-4]|version\s*[2-4])\b/i;
const CURRENT_SUBJECT = /^\s*(?:phase\s*(?:1|one)|stage\s*(?:1|one)|v1|version\s*1|for\s+(?:the\s+)?(?:mvp|launch|first\s+release)|initially|at\s+launch)\b/i;

function futureSpans(source) {
  const spans = [];
  let block = null, carry = null, offset = 0;
  for (const line of source.split('\n')) {
    const start = offset;
    offset += line.length + 1;
    if (!line.trim()) { carry = null; continue; }
    const heading = FUTURE_HEADING.exec(line);
    if (heading) { block = futureLabel(heading[1]); carry = null; continue; }
    if (block && SECTION_END.test(line)) block = null;
    const labelled = FUTURE_LINE.exec(line);
    if (labelled) { spans.push({ start, end: start + line.length, label: futureLabel(labelled[1]) }); continue; }
    if (block) { spans.push({ start, end: start + line.length, label: block }); continue; }
    for (const s of line.matchAll(/[^.!?]+[.!?]*/g)) {
      if (CURRENT_SUBJECT.test(s[0])) carry = null;
      else if (FUTURE_SUBJECT.test(s[0])) carry = futureLabel(s[0]);
      else if (carry) spans.push({ start: start + s.index, end: start + s.index + s[0].length, label: carry });
    }
  }
  return spans;
}

function scopeLabel(source, hit, decisionId, spans) {
  const { left, right } = clauseBounds(source, hit.start, hit.end);
  let trail = source.slice(hit.end, right).split(/[,;]/)[0];
  if (/^\s*(?:and|or)\b/i.test(trail)) trail = ''; // "pay online and eventually track orders"
  const text = `${source.slice(left, hit.start)}${hit.quote} ${trail}`;
  let m = FUTURE_STRONG.exec(text);
  if (m) return futureLabel(m[0]);
  if (!SCOPE_DECISIONS.has(decisionId)) return null;
  m = FUTURE_WEAK.exec(text);
  if (m) return futureLabel(m[0]);
  if (EXCLUDED_NOW.test(text)) return 'Not in launch scope';
  const span = spans.find(s => hit.start >= s.start && hit.start < s.end);
  return span ? span.label : null;
}

const NUMERIC = new Set(['deadline', 'budget', 'revisions']);
const SCOPE = new Set(['structure', 'features', 'device']);
function hasSpecificDesignEvidence(text) {
  return /\b(?:colou?rs?|palette|cream|gold|brown|black|white|blue|green|red|pink|purple|minimal|minimalist|layout|typography|font|spacing)\b/i.test(text);
}
function addFinding(findings, source, spans, decisionId, detail, quote, status, reason) {
  const def = BY_ID[decisionId];
  const hit = def && locate(source, quote);
  if (!hit) return false;

  const sentence = sentenceOf(source, hit.start);
  if (APPLICANT.test(sentence)) return false;
  if (ASKS.has(decisionId) && ESTIMATE_ASK.test(sentence)) return false;
  const asked = (decisionId === 'deadline' || decisionId === 'budget') && isQuestion(source, hit.start);
  if (asked && !(decisionId === 'deadline' ? DATE_PATTERN : BUDGET_PATTERN).test(hit.quote)) return false;
  
  let text = clean(detail) || hit.quote;
  let final = status === 'Confirmed' ? 'Confirmed' : 'Unclear';
  let why = clean(reason);
  let kind = null;
  const downgrade = (r, k) => { final = 'Unclear'; why = r; kind = k; };

  const { left } = clauseBounds(source, hit.start, hit.end);
  const lead = source.slice(left, hit.start);

  const phase = scopeLabel(source, hit, decisionId, spans);
  if (phase) {
    downgrade(phaseReason(phase), 'optional');
    if (!phaseMentioned(text, phase)) text = `${phase}: ${text}`;
  } else if (final === 'Confirmed') {
    const q = fold(hit.quote);
    const revisionBaseline =
      decisionId === 'revisions' &&
      /\b(?:would like|prefer(?:red|ence)?|my preference)\b[^.!?]{0,60}\b(?:two|2)\s+rounds?\b/i.test(hit.quote);

    if ((TENTATIVE.test(q) || LEAD_HEDGE.test(lead)) && !revisionBaseline) {
      downgrade('The wording is tentative, optional or undecided.', SCOPE.has(decisionId) ? 'optional' : 'undecided');
    } else if (['responsibilities', 'domain', 'hosting', 'approval'].includes(decisionId) && COMMITMENT_UNCLEAR.test(q)) {
      downgrade('This is an offer or preference, not a firm commitment.', 'undecided');
    } else if (asked) {
      downgrade('This appears inside a question, not as a stated requirement.', 'undecided');
    } else if (
      decisionId === 'deadline' &&
      NON_DEADLINE.test(sentence)
    ) {
      downgrade(
        'This date may be an event, posting or historical date, not the project deadline.',
        'other'
      );
    } else if (
      decisionId === 'deadline' &&
      !DEADLINE_CONTEXT.test(sentence)
    ) {
      downgrade(
        'A date appears, but it is not clearly identified as the project deadline.',
        'other'
      );
    } else if (
      decisionId === 'deadline' &&
      distinctValues(hit.quote, DATE_PATTERN, false).length > 1
    ) {
      downgrade(
        'More than one date is given. Confirm which one applies.',
        'conflict'
      );
    } else if (
      decisionId === 'deadline' &&
      (isRelativeDate(q) || qualifiedNear(source, hit, DATE_PATTERN, QUALIFIED_DATE))
    ) {
      downgrade(
        'The date is approximate, relative or not yet agreed.',
        'approximate'
      );
    }
    else if (decisionId === 'design' && DESIGN_REFERENCE_VAGUE.test(q)) {
      downgrade('The reference is too broad to identify a specific visual target.', 'vague');
    } else if (decisionId === 'done' && DONE_EXPECTATION_VAGUE.test(q)) {
      downgrade('This expectation has no measurable acceptance criteria.', 'vague');
    } else if (decisionId === 'budget' && NOT_PROJECT_MONEY.test(q)) {
      downgrade('This looks like a rate, salary or advertising spend, not the project budget.', 'other');
    } else if (decisionId === 'budget' && distinctValues(hit.quote, BUDGET_PATTERN, true).length > 1) {
      downgrade('Several different amounts are given. Confirm which one is the budget.', 'conflict');
    } else if (decisionId === 'budget' && qualifiedNear(source, hit, BUDGET_PATTERN, QUALIFIED_BUDGET)) {
      downgrade('The amount is approximate or conditional.', 'approximate');
    } else if (
      decisionId === 'design' &&
      mostlyVague(hit.quote) &&
      !hasSpecificDesignEvidence(text)
    ) {
      downgrade(
        'The design wording is vague or subjective and lacks a specific visual requirement.',
        'vague'
      );
    } else if (
      ['features', 'done'].includes(decisionId) &&
      mostlyVague(hit.quote)
    ) {
      downgrade(
        'The wording is vague or subjective and lacks a specific requirement.',
        'vague'
      );
    }
  }
    if (final === 'Confirmed' && TOPIC[decisionId] && !TOPIC[decisionId].test(hit.quote)) {
      downgrade('The quote does not clearly address this decision.', 'other');
    }

    if (final === 'Confirmed' && !shapeIsSpecific(decisionId, hit.quote)) {
      downgrade(SHAPE_REASON[decisionId], NUMERIC.has(decisionId) ? 'approximate' : 'vague');
    }

    if (final === 'Confirmed' && unsupportedClaim(text, hit.quote)) {
      downgrade('The summary goes beyond the quoted words.', 'other');
    }

    if (final === 'Confirmed' && hasVague(text)) {
      text = hit.quote;
    }

    if (final === 'Unclear' && !why) {
      why = 'This needs the client’s answer.';
    }
    findings.push({
      decisionId, label: def.label, priority: def.priority, status: final,
      detail: text, quote: hit.quote, start: hit.start, end: hit.end,
      reason: final === 'Unclear' ? why : '', origin: 'model',
      ...(phase ? { phase } : {}), ...(kind ? { kind } : {})
    });
    return true;
  }

  function dedupeOverlaps(findings) {
    const kept = [];

    for (const f of findings) {
      const existing = kept.find(
        k =>
          k.decisionId === f.decisionId &&
          k.start === f.start &&
          k.end === f.end
      );

      if (!existing) {
        kept.push(f);
      } else if (
        existing.status === 'Confirmed' &&
        f.status === 'Unclear'
      ) {
        kept[kept.indexOf(existing)] = f;
      }
    }

    return kept;
  }

  // ---------- contradictions the code can see for itself ----------
  const dateKey = f => ((f.quote.match(DATE_PATTERN) || [''])[0]).toLowerCase().replace(/\s+/g, ' ');
  const amountKey = f => ((f.quote.match(BUDGET_PATTERN) || [''])[0]).toLowerCase().replace(/[\s,]/g, '');

  // Two different confirmed values cannot both be the answer, unless the client corrected themselves.
  function resolveConflicts(source, findings, id, keyOf) {
    const live = findings.filter(f => f.decisionId === id && f.status === 'Confirmed' && keyOf(f))
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < live.length; i++) {
      const later = live[i];
      if (SUPERSEDE_CUE.test(source.slice(Math.max(0, later.start - 40), later.start))) {
        live.slice(0, i).forEach(f => {
          if (keyOf(f) !== keyOf(later)) { f.status = 'Unclear'; f.superseded = true; f.reason = 'The client corrected this later in the request.'; }
        });
      }
    }
    const still = findings.filter(f => f.decisionId === id && f.status === 'Confirmed' && keyOf(f));
    if (new Set(still.map(keyOf)).size > 1) {
      still.forEach(f => { f.status = 'Unclear'; f.kind = 'conflict'; f.reason = 'Different values are given. Confirm which one applies.'; });
    }
  }

  // ---------- hints for decisions the model skipped ----------
  // A hint is NOT a finding: it never counts as evidence and never changes a status. It only
  // tells the reader that the text may deserve a manual look.
  const HINTS = [
    ['deadline', DATE_PATTERN],
    ['budget', BUDGET_PATTERN],
    ['device', /\b(?:mobile|desktop|tablet|android|iphone|ipad)\b/i],
    ['revisions', /\brevisions?\b/i],
    ['approval', /\bapprov\w*\b/i],
    ['design', /\b(?:design|colour|color|palette|layout|typography|minimal|elegant)\b/i]
  ];

  const WEB_HINT = /\b(?:landing\s?page|web\s?app|e-?commerce|online store|shopify|wordpress|wix|domain|hosting)\b/i;
  const LOOK_HINT = /\b(?:design|logo|style|colou?rs?|layout|look)\b/i;

  function applicable(def, type, source = '') {
    if (!type) return true;
    if (def.applies === 'web') return ['website', 'app', 'other'].includes(type) || WEB_HINT.test(source);
    if (def.applies === 'visual') return type !== 'writing' || LOOK_HINT.test(source);
    return true;
  }

  
  const KIND_RANK = { conflict: 0, undecided: 1, optional: 2, approximate: 3, vague: 4, other: 5, missing: 6, superseded: 9 };

  // Findings carry the kind they were given when they were downgraded. Findings the model marked
  // Unclear itself are classified from their own reason and wording.
  function kindOf(f) {
    if (f.superseded) return 'superseded';
    if (f.kind) return f.kind;
    const q = fold(f.quote);
    const t = `${q} ${String(f.reason).toLowerCase()}`;
    if (/different values|conflict|contradict|disagree|compet/.test(t)) return 'conflict';
    if (/haven't decided|have not decided|don't know|do not know|not sure|undecided|not decided|to be decided|whether|who will/.test(t)) return 'undecided';
    if (TENTATIVE.test(q) || /optional|later|future|eventually|nice to have|not required|not mandatory|firm commitment|deferred/.test(t)) {
      return SCOPE.has(f.decisionId) ? 'optional' : 'undecided';
    }
    if (NUMERIC.has(f.decisionId)) return 'approximate';
    if (hasVague(f.quote) || /subjective|vague/.test(t) || f.decisionId === 'design') return 'vague';
    return 'other';
  }

  const NOUN = { deadline: 'calendar date', budget: 'amount', revisions: 'number of rounds' };
  // What a decision still needs once part of it is known. Generic questions are for Missing decisions only.
  const FOLLOW_UP = {
    deliverable: 'What exactly should be delivered?',
    structure: 'Which pages or sections are needed at launch?',
    features: 'Is this needed at launch, and what exactly should it do?',
    device: 'Is this required at launch, or optional?',
    deadline: 'What exact calendar date do you need it by?',
    done: 'How will we check that this is complete?',
    budget: 'What exact amount should I plan around?',
    responsibilities: 'Who will provide this, and by when?',
    domain: 'Who will manage the domain account and give the developer access?',
    design: 'Can you share 2 or 3 examples that show what you mean?',
    approval: 'Who has the final say on this?',
    hosting: 'Who will handle this after launch, and who pays for it?',
    revisions: 'How many rounds of changes are included?'
  };
  const VAGUE_TAIL = {
    design: 'What do you mean by this? Examples or references help.',
    features: 'What should it do, and how will we know it works?',
    done: 'How will we check that this is complete?'
  };
  const CURRENCY = /[₹$€£]|\b(?:rs|inr|usd|eur|gbp|rupees?|dollars?|euros?|pounds?)\b/i;
  const short = (t, n = 60) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
  const quoted = fs => [...new Set(fs.map(f => f.quote))].slice(0, 3).map(x => `“${short(x)}”`).join(', ');

  function sentenceFor(r, kind, fs) {
    const ev = quoted(fs);
    switch (kind) {
      case 'conflict': {
        const pattern = r.id === 'deadline' ? DATE_PATTERN : r.id === 'budget' ? BUDGET_PATTERN : null;
        const vals = pattern
          ? [...new Set(fs.flatMap(f => f.quote.match(new RegExp(pattern.source, 'gi')) || []))]
          : [];
        if (vals.length > 1) return `Which of these is the final ${r.id === 'deadline' ? 'agreed deadline' : 'project budget'}: ${vals.join(' or ')}?`;
        return `You wrote ${ev}, which do not agree. Which one applies?`;
      }
      case 'optional':
        return `You wrote ${ev}. Is this needed at launch, or can it wait?`;
      case 'approximate': {
        const noun = NOUN[r.id] || 'figure';
        const currency = r.id === 'budget' &&
          !CURRENCY.test(fs.map(f => f.quote).join(' '));

        return `You wrote ${ev}. What is the exact ${noun}${currency ? ' and currency' : ''}?`;
      }
      case 'vague':
        return `You wrote ${ev}. ${VAGUE_TAIL[r.id] || FOLLOW_UP[r.id] || 'What exactly do you mean?'}`;
      default:
        return `You wrote ${ev}. ${FOLLOW_UP[r.id] || r.question}`;
    }
  }

  function questionsFor(results) {
    const out = [];
    for (const r of results) {
      const open = r.findings.filter(f => f.status === 'Unclear' && !f.superseded);
      const now = open.filter(f => !f.phase);

      if (!open.length) {
        if (r.status !== 'Confirmed') out.push({ id: r.id, priority: r.priority, question: r.question, rank: KIND_RANK.missing });
        continue;
      }
      // Only explicit later-phase items remain: the client has already answered "not now".
      if (!now.length) {
        continue;
      }
      const groups = {};
      now.forEach(f => { (groups[kindOf(f)] ||= []).push(f); });
      const kinds = Object.keys(groups).sort((a, b) => KIND_RANK[a] - KIND_RANK[b]);
      out.push({ id: r.id, priority: r.priority, question: sentenceFor(r, kinds[0], groups[kinds[0]]), rank: KIND_RANK[kinds[0]] });
    }
    return out.sort((a, b) => (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9) ||
      BY_ID[a.id].order - BY_ID[b.id].order);
  }

  // ---------- main ----------
  function verifyAnalysis(source, raw) {
    source = typeof source === 'string' ? source : '';

    raw = raw && typeof raw === 'object' && !Array.isArray(raw)
      ? raw
      : {};

    const projectType = TYPES.includes(raw.projectType)
      ? raw.projectType
      : null;

    const spans = futureSpans(source);
    const items = Array.isArray(raw.items) ? raw.items : [];
    let findings = [];
    let removed = 0;

    for (const it of items.slice(0, MAX_ITEMS)) {
      if (!it || typeof it !== 'object' || !BY_ID[it.decisionId]) continue;
      const where = locate(source, it.quote);
      if (where && INSTRUCTION_LIKE.test(sentenceOf(source, where.start))) { removed++; continue; }
      addFinding(findings, source, spans, it.decisionId, it.detail, it.quote,
        String(it.status).toLowerCase() === 'confirmed' ? 'Confirmed' : 'Unclear', it.reason);
      if (!where) removed++; // quote not found in the request
    }

    findings = dedupeOverlaps(findings);
    resolveConflicts(source, findings, 'deadline', dateKey);
    resolveConflicts(source, findings, 'budget', amountKey);

    const results = DECISIONS.map(def => {
      const fs = findings.filter(f => f.decisionId === def.id);
      if (!fs.length && !applicable(def, projectType, source)) return { ...def, status: 'Not applicable', findings: [] };

      // Later-phase findings stay visible as Unclear rows but do not decide the current phase.
      const current = fs.filter(f => !f.phase);
      const blocking = current.some(f => f.status === 'Unclear' && !f.superseded && kindOf(f) !== 'optional');
      const status = !fs.length
        ? 'Missing'
        : current.some(f => f.status === 'Confirmed') && !blocking
          ? 'Confirmed'
          : 'Unclear';
      return { ...def, status, findings: fs };
    });
    const live = results.filter(r => r.status !== 'Not applicable');

    const rows = [];
    for (const r of live) {
      if (!r.findings.length) {
        const hint = (HINTS.find(([id]) => id === r.id) || [])[1];
        const m = hint && source.match(hint);
        rows.push({
          decisionId: r.id, label: r.label, priority: r.priority, status: 'Missing',
          detail: m ? `Not reported by the analysis. The text contains “${m[0]}”, so check it manually.` : 'Not mentioned in the request.',
          quote: '', reason: '', origin: 'none'
        });
      }
      rows.push(...r.findings);
    }
    rows.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || BY_ID[a.decisionId].order - BY_ID[b.decisionId].order || (a.start ?? 0) - (b.start ?? 0));
    rows.forEach((r, i) => { r.id = 'r' + i; });
    rows.forEach(r => { if (r.status === 'Unclear') r.kind = kindOf(r); });

    const settled = live.filter(r => r.status === 'Confirmed').length;
    const highPriority = live.filter(r => r.priority === 'High');

    const ready =
      highPriority.length > 0 &&
      highPriority.every(r => r.status === 'Confirmed');

    return {
      projectType: projectType || 'unknown',
      rows,
      results: live,
      notApplicable: results.filter(r => r.status === 'Not applicable').map(r => r.id),
      injection: INSTRUCTION_LIKE.test(source),
      truncated: items.length > MAX_ITEMS,
      quotesFound: new Set(rows.filter(r => r.quote).map(r => fold(r.quote))).size,
      removed,
      readiness: {
        settled,
        total: live.length,
        percent: live.length ? Math.round((settled / live.length) * 100) : 0,
        ready
      },
      questions: questionsFor(live)
    };
  }
  module.exports = { verifyAnalysis, includesQuote, hasVague, isRelativeDate, shapeIsSpecific, DATE_PATTERN, BUDGET_PATTERN };
