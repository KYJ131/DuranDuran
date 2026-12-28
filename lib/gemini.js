// 구글 제미나이에 물어보고 JSON을 돌려받는다. 키는 서버 환경변수에만 있고 화면으로 나가지 않는다.
const MODELS = [process.env.GEMINI_MODEL, 'gemini-3.1-flash-lite', 'gemini-3.5-flash'].filter((m, i, a) => m && a.indexOf(m) === i);
const BASE = process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta/models/';

const VOICE = "너는 별자리 운세와 감정 일기 앱 '두란두란'의 캐릭터 '두란'이야. 은하수를 헤엄치는 다정한 해달이고, 한국어로 이모지 없이 써.";

async function call(model, body, ms) {
  const res = await fetch(`${BASE}${model}:generateContent`, { method:'POST', headers:{ 'content-type':'application/json', 'x-goog-api-key':process.env.GEMINI_API_KEY }, body:JSON.stringify(body), signal:AbortSignal.timeout(ms) });
  return { status:res.status, data:await res.json().catch(() => null) };
}

// 에이전트용: 도구를 함께 보내고 모델의 답(글이나 도구 호출)을 그대로 돌려준다
async function generate(body, ms = 25000) {
  if (!process.env.GEMINI_API_KEY) throw Object.assign(new Error('no key'), { status:503 });
  let last = 502;
  for (const model of MODELS) {
    const { status, data } = await call(model, body, ms), content = data?.candidates?.[0]?.content;
    if (status === 200) return { role:'model', parts:content?.parts || [] };
    console.warn('gemini', model, status, data?.error?.status || ''); last = status;
    if (status === 401 || status === 403) throw Object.assign(new Error('key'), { status:503 });
  }
  throw Object.assign(new Error('gemini'), { status:last === 429 ? 429 : 502 });
}
// 글의 뜻을 숫자 768개로 바꾼다. 한 번에 여러 개를 보낸다
const EMBED = process.env.GEMINI_EMBED_MODEL || 'gemini-embedding-001';
async function embed(texts, taskType) {
  const out = [];
  for (let i = 0; i < texts.length; i += 50) {
    const requests = texts.slice(i, i + 50).map(text => ({ model:'models/' + EMBED, content:{ parts:[{ text }] }, taskType, outputDimensionality:768 }));
    const res = await fetch(`${BASE}${EMBED}:batchEmbedContents`, { method:'POST', headers:{ 'content-type':'application/json', 'x-goog-api-key':process.env.GEMINI_API_KEY }, body:JSON.stringify({ requests }), signal:AbortSignal.timeout(25000) }), data = await res.json().catch(() => null);
    if (!res.ok || data?.embeddings?.length !== requests.length) { console.warn('embed', res.status, data?.error?.status || ''); throw Object.assign(new Error('embed'), { status:res.status === 429 ? 429 : 502 }); }
    out.push(...data.embeddings.map(e => e.values));
  }
  return out;
}

async function askGemini(prompt, schema, ms = 25000) {
  if (!process.env.GEMINI_API_KEY) throw Object.assign(new Error('no key'), { status:503 });
  const base = { systemInstruction:{ parts:[{ text:VOICE }] }, contents:[{ role:'user', parts:[{ text:prompt }] }] };
  const forms = [{ responseFormat:{ text:{ mimeType:'application/json', schema } } }, { responseMimeType:'application/json', responseJsonSchema:schema }];
  let last = 502;
  for (const model of MODELS) for (const generationConfig of forms) {
    const { status, data } = await call(model, { ...base, generationConfig }, ms);
    if (status === 200) {
      const text = (data?.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
      try { return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')); } catch { last = 502; break; }
    }
    console.warn('gemini', model, status, data?.error?.status || '');
    last = status;
    if (status === 401 || status === 403) throw Object.assign(new Error('key'), { status:503 });
    if (status !== 400) break; // 400이면 JSON 요청 형식을 바꿔 한 번 더, 그 밖에는 다음 모델로
  }
  throw Object.assign(new Error('gemini'), { status:last === 429 ? 429 : 502 });
}

// 한국 날짜로 어제, 오늘, 내일만 받는다
const dayOk = d => /^\d{4}-\d\d-\d\d$/.test(d) && Math.abs(Date.parse(d) - Date.parse(new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10))) <= 864e5;
const fail = (res, e) => { res.setHeader('cache-control', 'no-store'); res.status(e.status || 502).json({ error:e.status === 429 ? 'busy' : e.status === 503 ? 'not_ready' : 'failed', ...(e.why && { why:e.why }) }); };

// 다른 사이트에서 이 서버를 가져다 쓰지 못하게 하고, 한 사람이 1분에 10번까지만 묻게 한다
const seen = new Map();
function guard(req, res, on) {
  const no = (code, error) => { res.status(code).json({ error }); return false; };
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return no(405, 'method');
  if (!on) return no(403, 'off');
  let host = ''; try { host = new URL(req.headers.origin || '').host; } catch {}
  if (host !== req.headers.host) return no(403, 'origin');
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0], now = Date.now(), l = (seen.get(ip) || []).filter(t => now - t < 60000);
  if (l.length >= 10) return no(429, 'busy');
  if (seen.size > 5000) seen.clear();
  seen.set(ip, [...l, now]); return true;
}
module.exports = { askGemini, generate, embed, VOICE, dayOk, fail, guard };
