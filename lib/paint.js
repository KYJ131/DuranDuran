// Cloudflare Workers AI의 FLUX.1 [schnell]에 은하 그림을 부탁한다. 무료 한도를 넘으면 요금 없이 오류가 오고, 앱은 코드로 그린 은하를 그대로 쓴다.
const BASE = process.env.CLOUDFLARE_BASE || 'https://api.cloudflare.com/client/v4/', MODEL = '@cf/black-forest-labs/flux-1-schnell';
const paintOn = () => !!(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
const SHAPE = {
  spiral:'a grand spiral galaxy with sweeping luminous arms, seen at a slight angle',
  heart:'a galaxy whose glowing gas and star clouds gently form the outline of a heart',
  ring:'a ring galaxy, a bright circular ring of stars around a small faint core',
  crescent:'an asymmetric galaxy with one long luminous arm curving like a crescent',
  burst:'a starburst galaxy with radiant streams of gas and stars bursting outward from its core',
};
// 앱의 감정 색(public/data.js) → 그림을 부탁하는 말
const COLOR = {
  '#FFC302':['warm gold','spiral'], '#FFB0C0':['soft rose pink','heart'], '#FFE66D':['pale lemon yellow','ring'], '#25BEAD':['clear turquoise','spiral'], '#FFFFFF':['pearl white','ring'],
  '#809DF0':['cornflower blue','crescent'], '#B2B9CA':['misty silver','crescent'], '#847299':['dusty lavender','crescent'], '#8B5E3C':['warm copper brown','ring'],
  '#F96516':['vivid orange','burst'], '#FD0000':['deep crimson red','burst'], '#939B3E':['olive green','burst'], '#4A3A7C':['deep indigo violet','crescent'],
};
// 목록에 있는 색만 받는다. 다른 글은 AI에게 닿지 않는다
function promptOf(colors) {
  if (!Array.isArray(colors) || !colors.length || colors.length > 4 || !colors.every(c => typeof c === 'string' && Object.hasOwn(COLOR, c))) return '';
  const [main, ...more] = colors.map(c => COLOR[c]);
  return `Deep space telescope photograph of ${SHAPE[main[1]]}. The whole galaxy glows mostly in ${main[0]}${more.length ? `, with smaller regions of ${more.map(m => m[0]).join(' and ')}` : ''}. Fine star dust, delicate dust lanes, tiny resolved stars, soft natural glow, realistic astrophotography. One single galaxy, centered, entirely inside the frame, with wide empty pure black space around it and a few tiny distant stars. No text, no planets, no people.`;
}
let rest = 0; // 한도가 찼다는 답을 받으면 잠시 묻지 않는다
async function paint(prompt, seed) {
  if (Date.now() < rest) throw Object.assign(new Error('rest'), { status:429 });
  const res = await fetch(`${BASE}accounts/${process.env.CLOUDFLARE_ACCOUNT_ID.trim()}/ai/run/${MODEL}`, { method:'POST', headers:{ 'content-type':'application/json', authorization:'Bearer ' + process.env.CLOUDFLARE_API_TOKEN.trim() }, body:JSON.stringify({ prompt, seed, steps:4 }), signal:AbortSignal.timeout(45000) });
  const out = await res.json().catch(() => null), data = Buffer.from(String(out?.result?.image || ''), 'base64');
  const type = data[0] === 0xff && data[1] === 0xd8 ? 'image/jpeg' : data[0] === 0x89 && data[1] === 0x50 ? 'image/png' : '';
  if (res.ok && type) return { type, data };
  console.warn('paint', res.status, out?.errors?.[0]?.code || '');
  if (res.status === 429) rest = Date.now() + 6e5;
  throw Object.assign(new Error('paint'), { status:res.status === 429 ? 429 : [401, 403, 404].includes(res.status) ? 503 : 502 });
}
module.exports = { paint, paintOn, promptOf, COLOR };
