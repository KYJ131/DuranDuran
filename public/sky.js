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
  const api = { sky, IDS, NAMES };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Sky = A ? api : null;
})(typeof self === 'object' ? self : globalThis);
