// 고른 도시의 시간별 날씨 (MET Norway, CC BY 4.0, 키 없음). 도시의 위치만 보내고 이용자 정보는 보내지 않는다.
const { CITY } = require('../public/sky.js');
const memo = new Map(), SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const word = (code, cloud) => /thunder/.test(code) ? '천둥번개' : /snow|sleet/.test(code) ? '눈' : /rain/.test(code) ? '비' : /fog/.test(code) ? '안개' : cloud < 25 ? '맑음' : cloud < 70 ? '구름 조금' : '흐림';
async function weather(city) {
  const [la, lo] = CITY[city], old = memo.get(city); if (old && Date.now() < old.t) return old.v;
  const res = await fetch(`${process.env.WEATHER_BASE || 'https://api.met.no'}/weatherapi/locationforecast/2.0/compact?lat=${la}&lon=${lo}`, { headers:{ 'user-agent':`duranduran/1.0 ${SITE ? 'https://' + SITE : '(local test)'}` }, signal:AbortSignal.timeout(7000) }), l = res.ok && (await res.json()).properties?.timeseries;
  if (!Array.isArray(l)) throw Object.assign(new Error('weather ' + res.status), { status:502 });
  const v = l.filter(x => x.data?.next_1_hours).slice(0, 48).map(x => { const k = new Date(Date.parse(x.time) + 9 * 36e5).toISOString(), i = x.data.instant.details, n = x.data.next_1_hours, cloud = Math.round(i.cloud_area_fraction); return { date:k.slice(0, 10), hour:+k.slice(11, 13), sky:word(n.summary.symbol_code, cloud), temp:Math.round(i.air_temperature), mm:n.details?.precipitation_amount || 0, cloud }; });
  memo.set(city, { t:Math.max(Date.now() + 30 * 6e4, Date.parse(res.headers.get('expires')) || 0), v }); return v;
}
module.exports = { weather };
