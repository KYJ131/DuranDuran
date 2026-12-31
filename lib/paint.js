// Cloudflare Workers AI의 FLUX.1 [schnell]에 은하 그림을 부탁한다. 무료 한도를 넘으면 요금 없이 오류가 오고, 앱은 코드로 그린 은하를 그대로 쓴다.
const BASE = process.env.CLOUDFLARE_BASE || 'https://api.cloudflare.com/client/v4/', MODEL = '@cf/black-forest-labs/flux-1-schnell';
// 환경변수에 따옴표, 줄바꿈, 명령어 전체처럼 다른 글자가 섞여 들어와도 필요한 값만 골라낸다
const accountOf = () => /(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/i.exec(process.env.CLOUDFLARE_ACCOUNT_ID || '')?.[0] || '';
const tokenOf = () => { const v = process.env.CLOUDFLARE_API_TOKEN || ''; return (/Bearer\s+([\w-]{30,})/.exec(v) || /(?<![\w-])([\w-]{30,})(?![\w-])/.exec(v))?.[1] || ''; };
const paintOn = () => !!(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN);
// 감정마다 정해진 분위기 안에서, 그림 번호에 따라 다른 모양과 각도를 고른다
const SHAPE = {
  spiral:['a grand design spiral galaxy with two sweeping luminous arms', 'a barred spiral galaxy with a bright straight bar and curling arms', 'a flocculent spiral galaxy with many short feathery arms', 'a loosely wound spiral galaxy with wide open arms', 'a tightly wound spiral galaxy with thin delicate arms', 'a spiral galaxy with a small companion galaxy joined by a bridge of stars'],
  heart:['a galaxy whose glowing gas gently forms the outline of a heart', 'two small galaxies leaning together, their joined glow shaped like a soft heart', 'a softly glowing heart-shaped cloud of stars and gas around a bright core', 'a galaxy with two rounded lobes of starlight meeting in a point like a heart'],
  ring:['a ring galaxy, a bright circular ring of stars around a small faint core', 'a galaxy with two thin concentric rings of stars', 'a wide lumpy ring galaxy dotted with bright star clusters', 'a polar ring galaxy, a glowing core crossed by a tilted ring', 'a soft round galaxy wrapped in a faint wide halo ring'],
  crescent:['an asymmetric galaxy with one long luminous arm curving like a crescent', 'a galaxy stretched into a long trailing tail of stars like a tadpole', 'a thin arc of stars and gas curving around a dim core', 'a galaxy seen nearly edge-on with a gently warped, drooping disk', 'a quiet irregular galaxy with a drifting veil of faint stars'],
  burst:['a starburst galaxy with radiant streams of gas bursting outward from its core', 'two galaxies colliding, with scattered sparks of new stars between them', 'an irregular galaxy with turbulent glowing filaments', 'a galaxy with bright jagged plumes of gas rising above and below its disk', 'a compact blazing galaxy surrounded by broken shells of gas'],
};
const ANGLE = ['seen face-on', 'seen at a slight angle', 'seen at a steep diagonal tilt', 'tilted to the left', 'tilted to the right', 'seen from slightly below'];
const FEEL = ['with crisp dark dust lanes', 'with a large soft glowing core', 'with a tiny brilliant core', 'with clusters of bright young stars along its edges', 'with wispy, translucent outer regions', 'with grainy, richly resolved stars'];
// 앱의 감정 색(public/data.js) → 그림을 부탁하는 말
const COLOR = {
  '#FFC302':['warm gold','spiral'], '#FFB0C0':['soft rose pink','heart'], '#FFE66D':['pale lemon yellow','ring'], '#25BEAD':['clear turquoise','spiral'], '#FFFFFF':['pearl white','ring'],
  '#809DF0':['cornflower blue','crescent'], '#B2B9CA':['misty silver','crescent'], '#847299':['dusty lavender','crescent'], '#8B5E3C':['warm copper brown','ring'],
  '#F96516':['vivid orange','burst'], '#FD0000':['deep crimson red','burst'], '#939B3E':['olive green','burst'], '#4A3A7C':['deep indigo violet','crescent'],
};
// 목록에 있는 색만 받는다. 다른 글은 AI에게 닿지 않는다
function promptOf(colors, seed = 1) {
  if (!Array.isArray(colors) || !colors.length || colors.length > 4 || !colors.every(c => typeof c === 'string' && Object.hasOwn(COLOR, c))) return '';
  const [main, ...more] = colors.map(c => COLOR[c]), S = SHAPE[main[1]], one = (l, n) => l[Math.floor(seed / n) % l.length];
  return `Deep space telescope photograph of ${one(S, 1)}, ${main[1] === 'heart' ? ANGLE[0] : one(ANGLE, 7)}, ${one(FEEL, 53)}. The whole galaxy glows mostly in ${main[0]}${more.length ? `, with smaller regions of ${more.map(m => m[0]).join(' and ')}` : ''}. Fine star dust, delicate dust lanes, tiny resolved stars, soft natural glow, realistic astrophotography. One single galaxy, centered, entirely inside the frame, with wide empty pure black space around it and a few tiny distant stars. No text, no planets, no people.`;
}
let rest = 0; // 한도가 찼다는 답을 받으면 잠시 묻지 않는다
async function paint(prompt, seed) {
  if (Date.now() < rest) throw Object.assign(new Error('rest'), { status:429 });
  const bad = (status, why) => { console.warn('paint', why); return Object.assign(new Error('paint'), { status, why }); };
  const account = accountOf(), token = tokenOf();
  if (!account) throw bad(503, 'account_format');
  if (!token) throw bad(503, 'token_format');
  const send = body => fetch(`${BASE}accounts/${account}/ai/run/${MODEL}`, { method:'POST', headers:{ 'content-type':'application/json', authorization:'Bearer ' + token }, body:JSON.stringify(body), signal:AbortSignal.timeout(45000) }).catch(() => { throw bad(502, 'no_answer'); });
  let res = await send({ prompt, seed, steps:4 });
  // 잠깐 거절되는 일이 있어 조금 쉬었다 두 번까지 다시 부탁한다. 한도 초과(429)와 키 문제는 다시 묻지 않는다
  for (let i = 1; i <= 2 && (res.status === 400 || res.status >= 500); i++) { await new Promise(ok => setTimeout(ok, 600 * i)); res = await send(i === 1 ? { prompt, seed, steps:4 } : { prompt, steps:4 }); }
  const out = await res.json().catch(() => null), data = Buffer.from(String(out?.result?.image || ''), 'base64');
  const type = data[0] === 0xff && data[1] === 0xd8 ? 'image/jpeg' : data[0] === 0x89 && data[1] === 0x50 ? 'image/png' : data.toString('latin1', 8, 12) === 'WEBP' ? 'image/webp' : '';
  if (res.ok && type) return { type, data };
  if (res.status === 429) rest = Date.now() + 6e5;
  throw bad(res.status === 429 ? 429 : [401, 403, 404].includes(res.status) ? 503 : 502, `cloudflare_${res.status}_${Number(out?.errors?.[0]?.code) || 0}`);
}
module.exports = { paint, paintOn, promptOf, COLOR };
