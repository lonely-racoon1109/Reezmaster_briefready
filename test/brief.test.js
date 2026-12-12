const test = require('node:test');
const assert = require('node:assert/strict');
const { verifyAnalysis } = require('../lib/verify');
const { buildBrief, buildQuestions } = require('../lib/brief');

const item = (decisionId, quote, status = 'confirmed', detail = quote, reason = '') => ({ decisionId, quote, status, detail, reason });
const analyse = (src, items) => verifyAnalysis(src, { projectType: 'website', items });

const SRC = 'I need a modern website for my bakery. People can order cakes online. Budget is flexible.';
const A = analyse(SRC, [
  item('deliverable', 'website', 'confirmed', 'A website for the bakery'),
  item('features', 'order cakes online', 'confirmed', 'Customers can order cakes online'),
  item('design', 'modern', 'unclear', 'Modern style', 'Subjective'),
  item('budget', 'Budget is flexible', 'confirmed', 'Flexible budget', 'No amount or range given')
]);

test('every confirmed line in the brief shows the client\'s own words', () => {
  const brief = buildBrief(A);
  assert.match(brief, /A website for the bakery \(client wrote: “website”\)/);
  assert.match(brief, /order cakes online \(client wrote: “order cakes online”\)/);
});

test('the brief states nothing the client did not say', () => {
  const brief = buildBrief(A);
  assert.doesNotMatch(brief, /Project type/);
  const confirmedBlock = brief.split('## Deliverables checklist')[0];
  assert.doesNotMatch(confirmedBlock, /Budget|flexible/i);   // unclear budget is not a fact
  assert.match(brief, /\*\*Budget:\*\* To be confirmed/);
  assert.match(brief, /\*\*Pages, screens or sections:\*\* To be confirmed/);
});

test('the deliverables checklist comes from confirmed details only', () => {
  const brief = buildBrief(A);
  const list = brief.split('## Deliverables checklist')[1].split('##')[0];
  assert.match(list, /\[ \] A website for the bakery/);
  assert.match(list, /\[ \] Customers can order cakes online/);
  assert.doesNotMatch(list, /modern/i);
});

test('questions are ordered High, Medium, then Low and quote the client\'s words', () => {
  const text = buildQuestions(A);
  const tags = [...text.matchAll(/\[(High|Medium|Low)\]/g)].map(m => m[1]);
  const rank = { High: 0, Medium: 1, Low: 2 };
  assert.deepEqual(tags, [...tags].sort((a, b) => rank[a] - rank[b]));
  assert.match(text, /You wrote “modern”/);
  assert.match(text, /You wrote “Budget is flexible”/);
});

test('long question lists are cut to 8 and say so', () => {
  const text = buildQuestions(analyse('Need a website', [item('deliverable', 'website')]));
  assert.equal(text.split('\n').filter(l => /^\d+\./.test(l)).length, 8);
  assert.match(text, /lower-priority question/);
});

test('with nothing open the questions say so', () => {
  assert.match(buildQuestions({ questions: [] }), /No open questions/);
});
