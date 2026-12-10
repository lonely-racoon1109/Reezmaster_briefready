const { DECISIONS, VAGUE, PRIORITY_ORDER } = require('./config');
const includesQuote = (source, quote) => typeof quote==='string' && quote.trim().length>0 && source.includes(quote);
const hasVague = (value) => {
  const words = String(value||'').toLowerCase().match(/[a-z]+/g) || [];
  return words.some(w => VAGUE.includes(w));
};
function applicable(decision, projectType) {
  if (decision.applies==='all') return true;
  if (decision.applies==='web') return ['website','app'].includes(projectType);
  if (decision.applies==='visual') return ['website','app','visual'].includes(projectType);
  return true;
}
function shapeIsSpecific(id, detail, quote) {
  const text = `${detail} ${quote}`;
  if (id==='deadline') return /\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?)\b/i.test(text);
  if (id==='budget') return /(?:\b\d[\d,]*(?:\.\d+)?\s*(?:k|lakh| lakhs| crore|cr)?\b|(?:₹|\$|€|£)\s*\d)/i.test(text);
  if (id==='structure' || id==='revisions') return /\b\d+\b/.test(text);
  return true;
}
function verifyAnalysis(source, raw) {
  const projectType = ['website','app','visual','writing','other'].includes(raw?.projectType) ? raw.projectType : 'other';
  const rawById = new Map((Array.isArray(raw?.decisions)?raw.decisions:[]).filter(x=>x && typeof x.id==='string').map(x=>[x.id,x]));
  let removed=0;
  const results = DECISIONS.map(def => {
    if (!applicable(def, projectType)) return {...def,status:'Not applicable',detail:'Not applicable to this project type.',quote:'',reason:'Excluded from readiness.'};
    const item=rawById.get(def.id);
    if (!item || item.state==='not_mentioned' || item.state==='not_applicable') return {...def,status:'Missing',detail:'Not mentioned in the request.',quote:'',reason:'No supported answer was found.'};
    const quote=typeof item.quote==='string'?item.quote.trim():'';
    if (!includesQuote(source,quote)) { removed++; return {...def,status:'Missing',detail:'No verifiable quotation was provided.',quote:'',reason:'Unsupported or absent quotation.'}; }
    const detail=String(item.detail||'').trim() || quote;
    const vague = item.state==='unclear' || hasVague(`${detail} ${quote}`) || !shapeIsSpecific(def.id,detail,quote);
    return {...def,status:vague?'Unclear':'Confirmed',detail,quote,reason:vague?(item.reason||'The wording needs a more specific answer.'):'Explicitly stated with supporting wording.'};
  });
  // A quote can exist but still be semantically misclassified. The UI and README state this limitation.
  const quotesFound = new Set(results.filter(x=>x.quote).map(x=>x.quote)).size;
  const applicableResults=results.filter(x=>x.status!=='Not applicable');
  const settled=applicableResults.filter(x=>x.status==='Confirmed').length;
  const items=results.filter(x=>x.status!=='Not applicable');
  const questions=items.filter(x=>x.status!=='Confirmed').sort((a,b)=>PRIORITY_ORDER[a.priority]-PRIORITY_ORDER[b.priority]).map(x=>({id:x.id,priority:x.priority,question:x.status==='Unclear'?`You mentioned “${x.quote}”. ${x.question}` : x.question}));
  return {projectType,results:items,notApplicable:results.filter(x=>x.status==='Not applicable').map(x=>x.id),quotesFound,removed,readiness:{settled,total:applicableResults.length,percent:applicableResults.length?Math.round(settled/applicableResults.length*100):0},questions};
}
module.exports={verifyAnalysis,includesQuote,hasVague,shapeIsSpecific};
