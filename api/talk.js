// 두란이와 이야기하며 일기 쓰기. 이용자가 이 방식을 고른 날의 대화만 받고, 어디에도 저장하지 않는다. 지난 일기와 이름은 받지 않는다.
const { fail, guard } = require('../lib/gemini.js'), { vectorOn } = require('../lib/vector.js'), { runDiary } = require('../lib/diary.js');
const DANGER = /죽고 ?싶|죽어버리|자살|자해|살기 ?싫|사라지고 ?싶|목숨을 끊|없어졌으면 좋겠/;
module.exports = async (req, res) => {
  if (!guard(req, res, vectorOn())) return;
  const b = req.body || {}, text = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '', now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const messages = (Array.isArray(b.messages) ? b.messages : []).slice(-24).map(m => ({ me:!!m?.me, text:text(m?.text, m?.me ? 500 : 1000) })).filter(m => m.text), date = text(b.date, 10);
  if (!messages.some(m => m.me) || !/^\d{4}-\d\d-\d\d$/.test(date) || Number.isNaN(Date.parse(date)) || Date.parse(date) > Date.parse(now) + 864e5) return res.status(400).json({ error:'bad_request' });
  if (messages.some(m => m.me && DANGER.test(m.text))) return res.status(200).json({ care:true });
  try { res.status(200).json(await runDiary(messages, { sign:text(b.sign, 10), act:text(b.act, 40), date, today:date === now, finish:b.finish === true, like:b.like === 'short' || b.like === 'long' ? b.like : '' })); } catch (e) { fail(res, e); }
};
