const { buildPrompt } = require('../lib/prompt');
const { analyzeWithGemini } = require('../lib/llm');
const { verifyAnalysis } = require('../lib/verify');
const { buildBrief, buildQuestions } = require('../lib/brief');
module.exports = async function handler(req,res) {
  if (req.method!=='POST') return res.status(405).json({error:'Method not allowed.'});
  const request=typeof req.body?.request==='string'?req.body.request.trim():'';
  if (request.length<12) return res.status(400).json({error:'Paste a little more detail (at least 12 characters).'});
  if (request.length>4000) return res.status(413).json({error:'Request is too long. Please keep it under 4,000 characters.'});
  try {
    const raw=await analyzeWithGemini(buildPrompt(request));
    const analysis=verifyAnalysis(request,raw);
    return res.status(200).json({...analysis,brief:buildBrief(analysis),questionsText:buildQuestions(analysis),source:'live'});
  } catch(e) {
    const status=e.status===429?429:(e.code==='NO_API_KEY'?503: e.status||502);
    return res.status(status).json({error:e.message||'Analysis failed. Please retry.',code:e.code||'ANALYSIS_ERROR'});
  }
};
