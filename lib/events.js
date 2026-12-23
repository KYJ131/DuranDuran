// 이번 달과 다음 달의 천문현상 (한국천문연구원 천문현상 정보, 공공데이터포털). KASI_KEY가 없으면 빈 목록이다.
const BASE = () => process.env.KASI_BASE || 'https://apis.data.go.kr', memo = new Map();
const key = () => { const k = (process.env.KASI_KEY || '').trim(); try { return k.includes('%') ? decodeURIComponent(k) : k; } catch { return k; } };
const clean = (v, n) => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
async function month(y, m) {
  const id = `${y}-${m}`, old = memo.get(id); if (old && Date.now() - old.t < 12 * 36e5) return old.v;
  const q = new URLSearchParams({ ServiceKey:key(), solYear:String(y), solMonth:String(m).padStart(2, '0'), numOfRows:'50', _type:'json' });
  const res = await fetch(`${BASE()}/B090041/openapi/service/AstroEventInfoService/getAstroEventInfo?${q}`, { headers:{ accept:'application/json' }, signal:AbortSignal.timeout(8000) }), t = await res.text(); let o; try { o = JSON.parse(t); } catch { throw Object.assign(new Error('events ' + res.status + ' ' + (/<returnAuthMsg>([^<]*)/.exec(t)?.[1] || '')), { status:502 }); }
  const code = o?.response?.header?.resultCode; if (code !== undefined && !/^0+$/.test(String(code))) throw Object.assign(new Error('events ' + code), { status:502 });
  const l = o?.response?.body?.items?.item, v = (Array.isArray(l) ? l : l ? [l] : []).map(x => { const d = String(x.locdate || ''), at = clean(x.astroTime, 20); return { date:/^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}` : '', title:clean(x.astroTitle || x.astroEvent, 60), text:clean(x.astroTitle ? x.astroEvent : '', 90), ...(at ? { time:at } : {}) }; }).filter(x => x.date && x.title);
  memo.set(id, { t:Date.now(), v }); return v;
}
async function events() { if (!key()) return []; const [y, m] = new Date(Date.now() + 9 * 36e5).toISOString().split('-').map(Number), n = m === 12 ? [y + 1, 1] : [y, m + 1]; return (await Promise.all([month(y, m), month(...n)])).flat().filter((x, i, l) => l.findIndex(y => y.date === x.date && y.title === x.title) === i).sort((a, b) => a.date < b.date ? -1 : 1); }
module.exports = { events };
