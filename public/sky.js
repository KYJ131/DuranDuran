// 오늘의 하늘: 실제 해, 달, 행성의 위치를 계산해 별자리 순위와 운의 세기를 정한다.
// 위치 계산은 astronomy.js(Astronomy Engine, MIT). 별자리는 별점에서 쓰는 12등분 황도궁 기준이다.
// 화면(브라우저)과 서버(api/fortune.js)가 이 파일을 함께 쓴다.
(root => {
  const A = typeof module === 'object' && module.exports ? require('./astronomy.js') : root.Astronomy;
  const IDS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
  const NAMES = ['양자리','황소자리','쌍둥이자리','게자리','사자자리','처녀자리','천칭자리','전갈자리','사수자리','염소자리','물병자리','물고기자리'];
  const BODY = { sun:'Sun', moon:'Moon', mercury:'Mercury', venus:'Venus', mars:'Mars', jupiter:'Jupiter', saturn:'Saturn' };
  const lon = (b, t) => b === 'Moon' ? A.EclipticGeoMoon(t).lon : b === 'Sun' ? A.SunPosition(t).elon : A.Ecliptic(A.GeoVector(b, t, true)).elon;
  // 별자리 한가운데에서 본 각도별 어울림. 30도마다의 값: 0 만남, 60 육십도, 90 직각, 120 삼각, 180 마주봄
  const GOOD = [1,.1,.7,-.8,1,-.3,-.5], HARD = [-.6,.1,.6,-.9,.8,-.2,-.8];
  const fit = (table, d) => { d = Math.abs(((d % 360) + 540) % 360 - 180) / 30; const i = Math.min(5, Math.floor(d)); return table[i] + (table[i+1] - table[i]) * (d - i); };
  const WEIGH = { all:{ moon:4, sun:1.2, mercury:.8, venus:1.2, mars:.8, jupiter:.6, saturn:.4 }, love:{ moon:2.4, venus:3 }, study:{ moon:1.8, mercury:3, jupiter:.6 }, health:{ moon:2, sun:1.6, mars:1.8 } };
  const memo = {};
  function sky(date) { // date: YYYY-MM-DD, 한국 시각 정오 기준
    if (memo[date]) return memo[date];
    const t = new Date(date + 'T03:00:00Z'), next = new Date(+t + 864e5), at = {}, back = [];
    for (const k in BODY) { at[k] = lon(BODY[k], t); if (k !== 'sun' && k !== 'moon' && ((lon(BODY[k], next) - at[k] + 540) % 360) - 180 < 0) back.push(k); }
    const score = (w, i) => Object.entries(w).reduce((s, [k, v]) => s + v * fit(k === 'mars' || k === 'saturn' ? HARD : GOOD, at[k] - (i * 30 + 15)), 0);
    const order = k => IDS.map((id, i) => ({ id, s:score(WEIGH[k], i) })).sort((a, b) => b.s - a.s).map(x => x.id);
    const phase = A.MoonPhase(t), lit = Math.round(A.Illumination('Moon', t).phase_fraction * 100), sign = k => NAMES[Math.floor(at[k] / 30) % 12];
    const moon = lit < 3 ? '거의 보이지 않는 달' : lit > 97 ? '보름 무렵의 둥근 달' : phase < 180 ? (lit < 40 ? '차오르는 초승달' : lit < 60 ? '반쯤 찬 상현달' : '차오르는 달') : (lit < 40 ? '가늘어지는 그믐달' : lit < 60 ? '반쯤 남은 하현달' : '기우는 달');
    const lv = {}; for (const k of ['love','study','health']) lv[k] = Object.fromEntries(order(k).map((id, i) => [id, i < 3 ? 0 : i < 7 ? 1 : i < 10 ? 2 : 3]));
    return memo[date] = { rank:order('all'), lv, at, lit, moon, moonSign:sign('moon'), signs:Object.fromEntries(Object.keys(BODY).map(k => [k, sign(k)])), back };
  }
  // 오늘 밤하늘: 도시에서 밤 9시에 보이는 달, 행성, 황도 별자리와 해, 달이 뜨고 지는 때
  const CITY = { 서울:[37.57,126.98], 인천:[37.46,126.71], 춘천:[37.88,127.73], 강릉:[37.75,128.88], 대전:[36.35,127.38], 대구:[35.87,128.6], 광주:[35.16,126.85], 부산:[35.18,129.08], 제주:[33.5,126.53] };
  const CENTER = [[2.6,21],[4.7,16],[7.1,23],[8.6,20],[10.7,13],[13.4,-4],[15.2,-15],[16.9,-27],[19.1,-28],[21,-18],[22.3,-11],[.5,13]]; // 실제 별자리 한가운데 (적경 시, 적위 도)
  const DIR = ['북','북동','동','남동','남','남서','서','북서'], dir = az => DIR[Math.round(az / 45) % 8];
  const PLANET = { moon:'달', mercury:'수성', venus:'금성', mars:'화성', jupiter:'목성', saturn:'토성' };
  const SHOWERS = [[1,3,'사분의자리',80],[4,22,'거문고자리',18],[5,5,'물병자리 에타',50],[8,12,'페르세우스자리',100],[10,21,'오리온자리',20],[11,17,'사자자리',15],[12,13,'쌍둥이자리',120]]; // [달, 날(그 밤부터 다음 날 새벽), 이름, 아주 좋은 조건에서 한 시간에 보이는 수]
  const kst = t => { if (!t) return ''; const d = new Date(+t.date + 9 * 36e5); return `${d.getUTCHours()}시 ${String(d.getUTCMinutes()).padStart(2, '0')}분`; };
  // 고른 시각(20은 저녁 8시, 27은 새벽 3시)에 달, 행성, 황도 별자리가 있는 높이와 방향. 지평선 아래도 함께 준다
  function places(date, city = '서울', hour = 21) {
    const [la, lo] = CITY[city] || CITY.서울, ob = new A.Observer(la, lo, 50), t = new Date(Date.parse(date + 'T00:00:00Z') + (hour - 9) * 36e5), hz = (ra, dec) => A.Horizon(t, ob, ra, dec, 'normal'), out = [];
    for (const [k, b] of Object.entries(BODY)) { if (k === 'sun') continue; const q = A.Equator(b, t, ob, true, true), h = hz(q.ra, q.dec); out.push({ k, n:PLANET[k], alt:h.altitude, az:h.azimuth, dir:dir(h.azimuth) }); }
    CENTER.forEach(([ra, dec], i) => { const h = hz(ra, dec); out.push({ k:IDS[i], sign:true, n:NAMES[i], alt:h.altitude, az:h.azimuth, dir:dir(h.azimuth) }); });
    return out;
  }
  // 별을 돌릴 때 쓰는 항성시와 위도, 그 시각의 해
  function frame(date, city = '서울', hour = 21) { const [la, lo] = CITY[city] || CITY.서울, ob = new A.Observer(la, lo, 50), t = new Date(Date.parse(date + 'T00:00:00Z') + (hour - 9) * 36e5), q = A.Equator('Sun', t, ob, true, true), h = A.Horizon(t, ob, q.ra, q.dec, 'normal'); return { lst:((A.SiderealTime(t) * 15 + lo) % 360 + 360) % 360, lat:la, sun:{ alt:h.altitude, az:h.azimuth } }; }
  // 해 지는 시각과 다음 날 해 뜨는 시각. 24를 넘으면 다음 날이다
  function span(date, city = '서울') { const [la, lo] = CITY[city] || CITY.서울, ob = new A.Observer(la, lo, 50), z = Date.parse(date + 'T00:00:00Z') - 9 * 36e5, noon = new Date(z + 12 * 36e5), set = A.SearchRiseSet('Sun', ob, -1, noon, 1), up = A.SearchRiseSet('Sun', ob, 1, noon, 1); return [set, up].map(e => (+e.date - z) / 36e5); }
  function night(date, city = '서울', hour = 21) {
    const [la, lo] = CITY[city] || CITY.서울, ob = new A.Observer(la, lo, 50), noon = new Date(date + 'T03:00:00Z'), t = new Date(Date.parse(date + 'T00:00:00Z') + (hour - 9) * 36e5), out = [];
    const hz = (ra, dec) => A.Horizon(t, ob, ra, dec, 'normal');
    for (const [k, b] of Object.entries(BODY)) { if (k === 'sun') continue; const q = A.Equator(b, t, ob, true, true), h = hz(q.ra, q.dec); if (h.altitude > 7) out.push({ k, n:PLANET[k], alt:h.altitude, az:h.azimuth, dir:dir(h.azimuth) }); }
    CENTER.forEach(([ra, dec], i) => { const h = hz(ra, dec); if (h.altitude > 12) out.push({ k:'sign', id:IDS[i], n:NAMES[i], alt:h.altitude, az:h.azimuth, dir:dir(h.azimuth) }); });
    const set = A.SearchRiseSet('Sun', ob, -1, noon, 1), rise = A.SearchRiseSet('Moon', ob, 1, noon, 1), down = A.SearchRiseSet('Moon', ob, -1, noon, 1), s = sky(date);
    return { list:out.sort((a, b) => b.alt - a.alt), sunset:kst(set), moonrise:kst(rise), moonset:kst(down), moon:s.moon, lit:Math.round(A.Illumination('Moon', t).phase_fraction * 100) };
  }
  function shower(date) { // 다음 유성우. 날짜는 해마다 비슷한 때를 쓴다
    const now = Date.parse(date), y = +date.slice(0, 4), l = SHOWERS.flatMap(([m, d, n, c]) => [y, y + 1].map(v => ({ n:n + ' 유성우', c, t:Date.UTC(v, m - 1, d) }))).filter(x => x.t >= now).sort((a, b) => a.t - b.t)[0], day = new Date(l.t).toISOString().slice(0, 10), lit = Math.round(A.Illumination('Moon', new Date(l.t + 15 * 36e5)).phase_fraction * 100);
    return { name:l.n, date:day, days:Math.round((l.t - now) / 864e5), count:l.c, lit };
  }
  const api = { sky, night, places, frame, span, shower, CITY, IDS, NAMES };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Sky = A ? api : null;
})(typeof self === 'object' ? self : globalThis);
