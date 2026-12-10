const test=require('node:test');const assert=require('node:assert/strict');
const {verifyAnalysis,includesQuote,hasVague,shapeIsSpecific}=require('../lib/verify');
const {DECISIONS}=require('../lib/config');
test('exact quote must exist in original text',()=>{assert.equal(includesQuote('Build a website','website'),true);assert.equal(includesQuote('Build a website','web site'),false);});
test('vague wording is detected',()=>{assert.equal(hasVague('a modern, clean website'),true);assert.equal(hasVague('a bakery website'),false);});
test('deadline, budget and counts require concrete evidence shape',()=>{assert.equal(shapeIsSpecific('deadline','ASAP','ASAP'),false);assert.equal(shapeIsSpecific('deadline','Launch 12 June 2027','12 June 2027'),true);assert.equal(shapeIsSpecific('budget','Flexible','Budget is flexible'),false);assert.equal(shapeIsSpecific('budget','₹50,000','₹50,000'),true);assert.equal(shapeIsSpecific('structure','five pages','five pages'),false);assert.equal(shapeIsSpecific('structure','5 pages','5 pages'),true);});
test('missing decisions are added and excluded decisions do not lower readiness',()=>{
 const source='Build a website with 5 pages and a contact form by 12 June 2027 for ₹50,000.';
 const raw={projectType:'website',decisions:[
  {id:'deliverable',state:'found',detail:'A website',quote:'website'},
  {id:'structure',state:'found',detail:'5 pages',quote:'5 pages'},
  {id:'features',state:'found',detail:'Contact form',quote:'contact form'},
  {id:'deadline',state:'found',detail:'12 June 2027',quote:'12 June 2027'},
  {id:'budget',state:'found',detail:'₹50,000',quote:'₹50,000'},
  {id:'design',state:'not_applicable'}
 ]};
 const result=verifyAnalysis(source,raw);
 assert.equal(result.results.length,11);assert.equal(result.notApplicable.length,0);
 assert.equal(result.results.find(x=>x.id==='done').status,'Missing');
 assert.equal(result.results.find(x=>x.id==='approval').status,'Missing');
 assert.equal(result.readiness.total,11);assert.equal(result.readiness.settled,5);
 assert.equal(DECISIONS.length,11);
});
test('unsupported quote cannot be confirmed',()=>{
 const result=verifyAnalysis('Need a website',{projectType:'website',decisions:[{id:'deliverable',state:'found',detail:'An app',quote:'mobile app'}]});
 assert.equal(result.results.find(x=>x.id==='deliverable').status,'Missing');assert.equal(result.removed,1);
});
test('relative deadline and flexible budget remain unclear',()=>{
 const source='Need a website ASAP. Budget is flexible.';
 const result=verifyAnalysis(source,{projectType:'website',decisions:[{id:'deadline',state:'found',detail:'ASAP',quote:'ASAP'},{id:'budget',state:'found',detail:'Flexible budget',quote:'Budget is flexible'}]});
 assert.equal(result.results.find(x=>x.id==='deadline').status,'Unclear');assert.equal(result.results.find(x=>x.id==='budget').status,'Unclear');
});
