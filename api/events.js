// 다가오는 하늘 소식. 받는 값이 없다.
const { fail } = require('../lib/gemini.js'), { events } = require('../lib/events.js');
module.exports = async (req, res) => { if (req.method !== 'GET') return res.status(405).json({ error:'method' }); try { const l = await events(); res.setHeader('cache-control', l.length ? 'public, max-age=0, s-maxage=43200' : 'no-store'); res.status(200).json({ events:l }); } catch (e) { console.warn(e.message); fail(res, e); } };
