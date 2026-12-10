window.BriefText = {
  makeBrief(a) {
    const out=['# Project brief','',`Project type: ${a.projectType||'Not specified'}`,'','## Confirmed details'];
    const yes=a.results.filter(x=>x.status==='Confirmed');
    if(!yes.length) out.push('No details are confirmed yet.');
    yes.forEach(x=>out.push(`- **${x.label}:** ${x.detail} — Client wording: “${x.quote}”`));
    out.push('','## To be confirmed');
    a.results.filter(x=>x.status!=='Confirmed').forEach(x=>out.push(`- **${x.label}:** To be confirmed${x.quote?` (client wrote: “${x.quote}”)`:''}`));
    out.push('','## Outstanding decisions checklist');
    a.results.filter(x=>x.status!=='Confirmed').forEach(x=>out.push(`- [ ] ${x.label}`));
    out.push('','> Draft only. A quote check confirms text exists; it does not prove the classification is correct.');
    return out.join('\n');
  },
  makeQuestions(a) { return a.questions.map((q,i)=>`${i+1}. [${q.priority}] ${q.question}`).join('\n') || 'No unresolved questions based on the checked decisions.'; }
};
