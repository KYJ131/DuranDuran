// 하루의 은하를 이미지 생성 AI(FLUX.1 schnell, Cloudflare Workers AI)로 그린다. 감정 색 코드만 받고, 일기 글이나 이름은 받지 않는다.
const { fail, guard } = require('../lib/gemini.js'), { paint, paintOn, promptOf } = require('../lib/paint.js');
const DAY = 40, days = new Map(); // 한 사람(같은 와이파이)이 하루에 그릴 수 있는 장수. 서버가 새로 켜지면 다시 센다
module.exports = async (req, res) => {
  if (!guard(req, res, paintOn())) return;
  const b = req.body || {}, seed = Number.isInteger(b.seed) && b.seed > 0 && b.seed < 2 ** 31 ? b.seed : 0, prompt = promptOf(b.colors, seed);
  if (!prompt || !seed) return res.status(400).json({ error:'bad_request' });
  const day = new Date().toISOString().slice(0, 10), key = day + String(req.headers['x-forwarded-for'] || '').split(',')[0], n = days.get(key) || 0;
  if (n >= DAY) return res.status(429).json({ error:'busy' });
  if (days.size > 5000) days.clear();
  days.set(key, n + 1);
  try { const { type, data } = await paint(prompt, seed); res.setHeader('content-type', type); res.status(200); res.end(data); } catch (e) { fail(res, e); }
};
