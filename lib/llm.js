async function analyzeWithGemini(prompt) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) { const e = new Error('Live analysis is not configured. Add GEMINI_API_KEY on the server, or use a pre-computed sample.'); e.code='NO_API_KEY'; throw e; }
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method:'POST', headers:{'Content-Type':'application/json'}, signal:controller.signal,
      body:JSON.stringify({ contents:[{role:'user',parts:[{text:prompt}]}], generationConfig:{temperature:0.1,maxOutputTokens:3500,responseMimeType:'application/json'} })
    });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) {
      const e = new Error(response.status===429 ? 'Gemini free quota or rate limit has been reached. Live analysis is temporarily unavailable; use a sample or try after quota resets.' : (data.error?.message || `Gemini request failed (${response.status}).`));
      e.status=response.status; e.code=response.status===429?'QUOTA': 'LLM_ERROR'; throw e;
    }
    const text = data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
    if (!text) throw Object.assign(new Error('Gemini returned an empty response. Please retry.'),{code:'INVALID_RESPONSE'});
    try { return JSON.parse(text); } catch { throw Object.assign(new Error('Gemini returned invalid JSON. Please retry.'),{code:'INVALID_JSON'}); }
  } catch (e) {
    if (e.name==='AbortError') throw Object.assign(new Error('Gemini took too long to respond. Please retry.'),{code:'TIMEOUT'});
    throw e;
  } finally { clearTimeout(timeout); }
}
module.exports = { analyzeWithGemini };
