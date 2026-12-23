// 벡터DB(Upstash Vector). 별자리 자료(lore), 행동 카드(action), 일기 질문(question)의 뜻을 숫자 768개로 바꿔 넣어 두고, 뜻이 가까운 것을 찾는다.
const crypto = require('crypto'), KIND = { lore:require('../data/knowledge.json'), action:require('../data/actions.json'), question:require('../data/questions.json') }, { embed } = require('./gemini.js');
const URL_ = () => (process.env.UPSTASH_VECTOR_REST_URL || '').replace(/\/$/, ''), TOKEN = () => process.env.UPSTASH_VECTOR_REST_TOKEN;
const ns = k => k + '-' + crypto.createHash('sha1').update(JSON.stringify(KIND[k])).digest('hex').slice(0, 8); // 자료가 바뀌면 새 칸에 다시 넣는다
const vectorOn = () => !!(URL_() && TOKEN() && process.env.GEMINI_API_KEY);
async function db(path, body) {
  const res = await fetch(URL_() + path, { method:body ? 'POST' : 'GET', headers:{ authorization:'Bearer ' + TOKEN(), 'content-type':'application/json' }, body:body && JSON.stringify(body), signal:AbortSignal.timeout(10000) });
  const data = await res.json().catch(() => null);
  if (!res.ok) { console.warn('vector', path, res.status, data?.error || ''); throw Object.assign(new Error('vector'), { status:502 }); }
  return data.result;
}
const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / Math.sqrt(x * y); };
const ready = {};
// 처음 한 번 자료를 넣는다. 막 넣은 자료는 DB에 나타나기까지 조금 걸려서, 그동안은 넣은 숫자로 직접 비교한다.
function prepare(kind) {
  const DOCS = KIND[kind], NS = ns(kind);
  return ready[kind] ||= (async () => {
    const info = await db('/info');
    if (info.dimension !== 768) { console.warn(`vector: 차원이 ${info.dimension}이에요. 768로 만든 인덱스가 필요해요.`); throw Object.assign(new Error('dimension'), { status:503 }); }
    if ((info.namespaces?.[NS]?.vectorCount || 0) >= DOCS.length) return null;
    const vectors = await embed(DOCS.map(d => `${d.title}\n${d.text}`), 'RETRIEVAL_DOCUMENT');
    const rows = DOCS.map((d, i) => ({ id:d.id, vector:vectors[i], metadata:{ title:d.title }, data:d.text }));
    await db('/upsert/' + NS, rows);
    return rows;
  })().catch(e => { ready[kind] = null; throw e; });
}
async function search(query, topK = 4, kind = 'lore') {
  const NS = ns(kind), fresh = await prepare(kind), [vector] = await embed([query], 'RETRIEVAL_QUERY');
  let hits = await db('/query/' + NS, { vector, topK, includeMetadata:true, includeData:true });
  if (fresh && hits.length < topK) hits = fresh.map(r => ({ ...r, score:(1 + cos(vector, r.vector)) / 2 })).sort((a, b) => b.score - a.score).slice(0, topK);
  return hits.map(h => ({ id:h.id, title:h.metadata?.title || '', text:h.data || '', score:Math.round(h.score * 1000) / 1000 }));
}
module.exports = { search, vectorOn };
