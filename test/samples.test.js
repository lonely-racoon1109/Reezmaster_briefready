const test = require('node:test');
const assert = require('node:assert/strict');
const SAMPLES = require('../lib/samples');
const { verifyAnalysis } = require('../lib/verify');
const { buildBrief } = require('../lib/brief');

// What each prepared sample must produce. Checked by hand against the request text.
const EXPECTED = {
  bakery:        { Confirmed: 3, Unclear: 5, Missing: 6,  settled: 3, total: 13, quotes: 8, removed: 0 }
};

test('every sample has an expectation, and every expectation has a sample', () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), Object.keys(EXPECTED).sort());
});

for (const [id, want] of Object.entries(EXPECTED)) {
  const sample = SAMPLES[id];
  const r = verifyAnalysis(sample.request, sample.raw);
  const count = s => r.rows.filter(x => x.status === s).length;

  test(`sample "${id}" produces the expected review`, () => {
    for (const s of ['Confirmed', 'Unclear', 'Missing']) assert.equal(count(s), want[s], s);
    assert.equal(r.readiness.settled, want.settled);
    assert.equal(r.readiness.total, want.total);
    assert.equal(r.quotesFound, want.quotes);
    assert.equal(r.removed, want.removed);
  });

  test(`sample "${id}": every quote and highlight position matches the request`, () => {
    for (const x of r.rows.filter(row => row.quote)) {
      assert.equal(sample.request.slice(x.start, x.end), x.quote);
    }
    assert.ok(r.rows.filter(x => x.status === 'Missing').every(x => !x.quote));
  });

  test(`sample "${id}": nothing Confirmed carries vague wording or an unspecific value`, () => {
    const { hasVague, shapeIsSpecific } = require('../lib/verify');
    for (const x of r.rows.filter(row => row.status === 'Confirmed')) {
      assert.equal(hasVague(x.quote), false, x.quote);
      assert.equal(shapeIsSpecific(x.decisionId, x.quote), true, x.quote);
    }
  });

  test(`sample "${id}": the brief only states confirmed details`, () => {
    const brief = buildBrief(r);
    for (const x of r.rows.filter(row => row.status === 'Confirmed')) assert.ok(brief.includes(x.quote));
    for (const x of r.rows.filter(row => row.status === 'Unclear' && row.origin !== 'code')) {
      const confirmedPart = brief.split('## To be confirmed')[0];
      assert.equal(confirmedPart.includes(`“${x.quote}”`), false, x.quote);
    }
  });
}

test('the samples exercise what the checker is for', () => {
  const bakery = verifyAnalysis(SAMPLES.bakery.request, SAMPLES.bakery.raw);
  // The prepared model output marks these two Confirmed; the checker must overrule it.
  assert.ok(SAMPLES.bakery.raw.items.some(i => i.quote === 'simple and clean' && i.status === 'unclear'));
  assert.equal(bakery.rows.find(r => r.quote === 'simple and clean').status, 'Unclear');
  assert.equal(bakery.rows.find(r => r.quote === 'Budget is flexible').status, 'Unclear');
});
