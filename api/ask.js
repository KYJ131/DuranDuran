// 두란이에게 물어보기. 질문 글만 구글로 보내고 저장하지 않는다. 일기와 이름은 받지 않는다.
const { fail, guard } = require('../lib/gemini.js'), { vectorOn } = require('../lib/vector.js'), { runAgent } = require('../lib/agent.js');
const DANGER = /죽고 ?싶|죽어버리|자살|자해|살기 ?싫|사라지고 ?싶|목숨을 끊|없어졌으면 좋겠/;
module.exports = async (req, res) => {
  if (!guard(req, res, vectorOn())) return;
  const b = req.body || {}, text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', q = text(b.question, 200);
  if (!q) return res.status(400).json({ error:'bad_request' });
  if (DANGER.test(q)) return res.status(200).json({ care:true });
  const history = (Array.isArray(b.history) ? b.history : []).slice(-6).map(h => ({ me:!!h?.me, text:text(h?.text, 500) })).filter(h => h.text && !DANGER.test(h.text));
  while (history.length && !history[0].me) history.shift();
  try { res.status(200).json(await runAgent(q, history, text(b.sign, 10))); } catch (e) { fail(res, e); }
};
