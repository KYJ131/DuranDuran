// 별자리별 오늘의 운세. 같은 날 같은 별자리는 모두에게 같은 글이라, 하루에 최대 12번만 제미나이에 묻도록 저장해 둔다.
// 개인 정보나 일기는 받지도 보내지도 않는다.
const { sky, IDS, NAMES } = require('../public/sky.js');
const { askGemini, fail } = require('../lib/gemini.js');
const LEVELS = ['매우 좋아요','좋아요','보통이에요','조심해요'];
const TRAIT = ['열정, 돌진','안정, 현실감','호기심, 에너지','보호, 감수성','자의식, 무대','분석, 실용','균형, 미적 감각','심연, 강렬함','모험, 확장','인내, 현실성','혁신, 개성','감수성, 몽환'];
const KEYS = { detail:'총운 두 문장, 50자 이내', act:"행운의 행동. 누구나 오늘 할 수 있는 구체적인 일, 20자 이내, '~기'로 끝내기", topic:'오늘의 일기 주제 질문 한 문장, 40자 이내', love:'연애운 두 문장, 80자 이내', study:'학업운 두 문장, 80자 이내', health:'건강운 두 문장, 80자 이내' };
const schema = { type:'object', properties:Object.fromEntries(Object.entries(KEYS).map(([k, description]) => [k, { type:'string', description }])), required:Object.keys(KEYS) };
const memo = new Map();

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, date = q.get('date') || '', i = IDS.indexOf(q.get('sign'));
  const korea = Date.parse(new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10));
  if (req.method !== 'GET' || i < 0 || !/^\d{4}-\d\d-\d\d$/.test(date) || !(Math.abs(Date.parse(date) - korea) <= 864e5)) return res.status(400).json({ error:'bad_request' });
  const key = date + IDS[i];
  try {
    if (!memo.has(key)) {
      if (memo.size > 60) memo.clear();
      const s = sky(date), id = IDS[i], lv = k => LEVELS[s.lv[k][id]];
      const job = askGemini(`오늘은 ${date}. 별점에서 쓰는 12궁 기준으로 달은 ${s.moonSign}에 있고 ${s.moon}이야. 태양은 ${s.signs.sun}, 금성은 ${s.signs.venus}, 수성은 ${s.signs.mercury}, 화성은 ${s.signs.mars}에 있어.
${NAMES[i]}(성격: ${TRAIT[i]})의 오늘 순위는 12개 중 ${s.rank.indexOf(id) + 1}위, 연애운 '${lv('love')}', 학업운 '${lv('study')}', 건강운 '${lv('health')}'이야.
가볍게 재미로 보는 운세를 존댓말(해요체)로 써. 세기에 맞게 쓰되 겁을 주거나 질병, 사고, 돈의 손익을 단정하지 마. '보통이에요'나 '조심해요'인 운세도 나쁘다고 말하지 말고, 오늘 할 수 있는 일을 권하며 끝내. 별자리 성격이 자연스럽게 드러나게 해. 어려운 점성술 용어는 쓰지 마.`, schema)
        .then(r => { const o = Object.fromEntries(Object.keys(KEYS).map(k => [k, typeof r?.[k] === 'string' ? r[k].trim().slice(0, 200) : ''])); if (Object.values(o).some(v => !v)) throw Object.assign(new Error('empty'), { status:502 }); return o; });
      memo.set(key, job); job.catch(() => memo.delete(key));
    }
    const out = await memo.get(key);
    res.setHeader('cache-control', 'public, max-age=0, s-maxage=86400'); res.status(200).json(out);
  } catch (e) { fail(res, e); }
};
