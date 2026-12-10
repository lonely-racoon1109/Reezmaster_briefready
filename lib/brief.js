function buildBrief(analysis) {
  const lines=['# Project brief','',`Project type: ${analysis.projectType || 'Not specified'}`,'','## Confirmed details'];
  const confirmed=analysis.results.filter(x=>x.status==='Confirmed');
  if (!confirmed.length) lines.push('No details are confirmed yet.');
  confirmed.forEach(x=>lines.push(`- **${x.label}:** ${x.detail} — Client wording: “${x.quote}”`));
  lines.push('','## To be confirmed');
  analysis.results.filter(x=>x.status!=='Confirmed').forEach(x=>lines.push(`- **${x.label}:** To be confirmed${x.quote?` (client wrote: “${x.quote}”; ${x.reason})`:''}`));
  lines.push('','## Outstanding decisions checklist');
  analysis.results.filter(x=>x.status!=='Confirmed').forEach(x=>lines.push(`- [ ] ${x.label}`));
  lines.push('','> This is a working draft, not a contract. A quotation check confirms that text exists in the request; it does not prove that the classification is correct.');
  return lines.join('\n');
}
function buildQuestions(analysis) {
  if (!analysis.questions.length) return 'No unresolved questions based on the checked decisions.';
  return analysis.questions.map((q,i)=>`${i+1}. [${q.priority}] ${q.question}`).join('\n');
}
module.exports={buildBrief,buildQuestions};
