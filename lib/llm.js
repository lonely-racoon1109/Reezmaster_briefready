// The only file that knows which AI provider is used.
// Errors carry a code; messages are fixed text, and request content is never logged.

const fail = (code, message, status) => Object.assign(new Error(message), { code, status });

async function analyzeWithGroq(prompt) {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    throw fail('NO_API_KEY', 'Live analysis is not configured on this server. Use a pre-computed sample.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      signal: controller.signal,
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0,
        max_completion_tokens: 5000,
        reasoning_effort: 'low',
        reasoning_format: 'hidden',
        response_format: { type: 'json_object' }
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      console.error('AI provider error:', response.status, data.error?.code || ''); // never log content
      if (response.status === 429) {
        throw fail('QUOTA', 'The AI provider’s rate limit or free quota has been reached. Try again later, or use a pre-computed sample.', 429);
      }
      if (response.status === 401 || response.status === 403) {
        throw fail('AUTH_ERROR', 'The AI provider rejected the API key. Check the server configuration.', 502);
      }
      throw fail('LLM_ERROR', 'The AI provider returned an error. Please retry.', 502);
    }

    const text = data.choices?.[0]?.message?.content;
    if (!text) throw fail('INVALID_RESPONSE', 'The AI returned an empty response. Please retry.', 502);

    try {
      return JSON.parse(text);
    } catch {
      console.error('AI returned invalid JSON; finish_reason:', data.choices?.[0]?.finish_reason);
      throw fail('INVALID_JSON', 'The AI returned an unreadable answer. Please retry.', 502);
    }
  } catch (e) {
    if (e.name === 'AbortError') throw fail('TIMEOUT', 'The AI took too long to respond. Please retry.', 504);
    if (e.code) throw e;
    throw fail('LLM_ERROR', 'Could not reach the AI provider. Please retry.', 502);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { analyzeWithGroq };
