// 고른 도시의 앞으로 이틀 날씨. 도시 이름만 받는다.
const { fail } = require('../lib/gemini.js'), { weather } = require('../lib/weather.js'), { CITY } = require('../public/sky.js');
module.exports = async (req, res) => {
  const city = new URL(req.url, 'http://x').searchParams.get('city') || '';
  if (req.method !== 'GET' || !Object.hasOwn(CITY, city)) return res.status(400).json({ error:'bad_request' });
  try { const hours = await weather(city); res.setHeader('cache-control', 'public, max-age=0, s-maxage=1800'); res.status(200).json({ hours }); } catch (e) { console.warn(e.message); fail(res, e); }
};
