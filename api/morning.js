// 오늘의 행동 후보. 날짜만 받고, 하루에 한 번 만들어 모두가 함께 쓴다.
const { fail, dayOk } = require('../lib/gemini.js'), { vectorOn } = require('../lib/vector.js'), { runMorning } = require('../lib/agent.js');
const memo = new Map();
module.exports = async (req, res) => {
  const date = new URL(req.url, 'http://x').searchParams.get('date') || '';
  if (req.method !== 'GET' || !dayOk(date)) return res.status(400).json({ error:'bad_request' });
  if (!vectorOn()) return fail(res, { status:503 });
  try {
    if (!memo.has(date)) { if (memo.size > 5) memo.clear(); const job = runMorning(date); memo.set(date, job); job.catch(() => memo.delete(date)); }
    const out = await memo.get(date);
    res.setHeader('cache-control', 'public, max-age=0, s-maxage=86400'); res.status(200).json(out);
  } catch (e) { fail(res, e); }
};
