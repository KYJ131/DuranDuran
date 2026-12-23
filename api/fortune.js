// 별자리별 오늘의 운세. 같은 날 같은 별자리는 모두에게 같은 글이라, 하루에 최대 12번만 제미나이에 묻도록 저장해 둔다.
// 개인 정보나 일기는 받지도 보내지도 않는다.
const { sky, IDS, NAMES } = require('../public/sky.js');
const { askGemini, fail, dayOk } = require('../lib/gemini.js');
const LEVELS = ['매우 좋아요','좋아요','보통이에요','조심해요'];
const TRAIT = ['열정, 돌진','안정, 현실감','호기심, 에너지','보호, 감수성','자의식, 무대','분석, 실용','균형, 미적 감각','심연, 강렬함','모험, 확장','인내, 현실성','혁신, 개성','감수성, 몽환'];
const KEYS = { detail:'총운 두 문장, 50자 이내', topic:'오늘의 일기 주제 질문 한 문장, 40자 이내', love:'연애운 두 문장, 80자 이내', study:'학업운 두 문장, 80자 이내', health:'건강운 두 문장, 80자 이내' };
const schema = { type:'object', properties:Object.fromEntries(Object.entries(KEYS).map(([k, description]) => [k, { type:'string', description }])), required:Object.keys(KEYS) };
// 뜻을 모르면 이상하게 읽히는 말. 섞이면 한 번 다시 쓰게 하고, 또 섞이면 앱이 준비된 문구를 쓴다
const STARRY = new RegExp(NAMES.join('|') + '|행성|태양|수성|금성|화성|목성|토성|역행|(^|\\s)달(이|은|의|빛|처럼|도)(\\s|$)');
const memo = new Map();

module.exports = async (req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, date = q.get('date') || '', i = IDS.indexOf(q.get('sign'));
  if (req.method !== 'GET' || i < 0 || !dayOk(date)) return res.status(400).json({ error:'bad_request' });
  const key = date + IDS[i];
  try {
    if (!memo.has(key)) {
      if (memo.size > 60) memo.clear();
      const s = sky(date), id = IDS[i], lv = k => LEVELS[s.lv[k][id]];
      const prompt = `오늘은 ${date}.
${NAMES[i]}(성격: ${TRAIT[i]})의 오늘 순위는 12개 중 ${s.rank.indexOf(id) + 1}위, 연애운 '${lv('love')}', 학업운 '${lv('study')}', 건강운 '${lv('health')}'이야.
가볍게 재미로 보는 운세를 존댓말(해요체)로 써. 세기에 맞게 쓰되 겁을 주거나 질병, 사고, 돈의 손익을 단정하지 마. '보통이에요'나 '조심해요'인 운세도 나쁘다고 말하지 말고, 오늘 할 수 있는 일을 권하며 끝내. 별자리 성격이 자연스럽게 드러나게 해. 별자리 이름, 달, 태양, 행성 이야기는 문구에 쓰지 말고, 누구나 바로 알아듣는 일상의 말로만 써.`, x = r => r && Object.values(r).some(v => STARRY.test(v));
      const job = askGemini(prompt, schema).then(r => x(r) ? askGemini(prompt+'\n방금 쓴 글에 별자리나 달, 행성 이야기가 있었어. 그 말을 빼고 다시 써.', schema) : r)
        .then(r => { if (x(r)) throw Object.assign(new Error('starry'), { status:502 }); const o = Object.fromEntries(Object.keys(KEYS).map(k => [k, typeof r?.[k] === 'string' ? r[k].trim().slice(0, 200) : ''])); if (Object.values(o).some(v => !v)) throw Object.assign(new Error('empty'), { status:502 }); return o; });
      memo.set(key, job); job.catch(() => memo.delete(key));
    }
    const out = await memo.get(key);
    res.setHeader('cache-control', 'public, max-age=0, s-maxage=86400'); res.status(200).json(out);
  } catch (e) { fail(res, e); }
};
