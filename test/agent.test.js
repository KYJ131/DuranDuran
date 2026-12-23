// 가짜 제미나이와 가짜 벡터DB로 에이전트를 시험한다
const { test, before, after } = require('node:test'), assert = require('node:assert'), http = require('http');
let gem, db, api, morning, script = [], sent = [], store = {}, upserts = 0, dim = 768, embeds = 0;
const listen = f => new Promise(ok => { const s = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; f(q, b ? JSON.parse(b) : null, (c, o) => { r.statusCode = c; r.end(JSON.stringify(o)); }); }).listen(0, () => ok(s)); });
// 글자 둘씩 묶어 센 값으로 뜻이 가까운 척하는 가짜 임베딩
const vec = t => { const v = Array(768).fill(0.001); for (let i = 0; i < t.length - 1; i++) v[(t.charCodeAt(i) * 31 + t.charCodeAt(i + 1)) % 768]++; return v; };
const cos = (a, b) => { let d = 0, x = 0, y = 0; a.forEach((v, i) => { d += v * b[i]; x += v * v; y += b[i] ** 2; }); return d / Math.sqrt(x * y); };
const say = text => ({ parts:[{ text }] }), use = (name, args = {}) => ({ parts:[{ functionCall:{ name, args, id:'c1' }, thoughtSignature:'sig' }] });
before(async () => {
  gem = await listen((q, b, send) => { if (q.url.includes('batchEmbed')) { embeds++; return send(200, { embeddings:b.requests.map(x => ({ values:vec(x.content.parts[0].text) })) }); } sent.push(b); const next = script.shift(); next === 429 ? send(429, {}) : send(200, { candidates:[{ content:next }] }); });
  db = await listen((q, b, send) => { assert.equal(q.headers.authorization, 'Bearer t'); const [, op, ns] = q.url.split('/');
    if (op === 'info') return send(200, { result:{ dimension:dim, namespaces:Object.fromEntries(Object.entries(store).map(([k, v]) => [k, { vectorCount:v.length }])) } });
    if (op === 'upsert') { upserts++; store[ns] = b; return send(200, { result:'Success' }); }
    send(200, { result:(store[ns] || []).map(x => ({ id:x.id, score:(1 + cos(x.vector, b.vector)) / 2, metadata:x.metadata, data:x.data })).sort((a, c) => c.score - a.score).slice(0, b.topK) }); });
  Object.assign(process.env, { GEMINI_API_KEY:'k', GEMINI_BASE:`http://localhost:${gem.address().port}/`, UPSTASH_VECTOR_REST_URL:`http://localhost:${db.address().port}`, UPSTASH_VECTOR_REST_TOKEN:'t' });
  api = require('../api/ask.js'); morning = require('../api/morning.js');
});
after(() => { gem.close(); db.close(); });
const ask = async (body, ip = String(Math.random())) => { const out = { code:0, body:null }, res = { setHeader() {}, status(c) { out.code = c; return res; }, json(o) { out.body = o; } }; await api({ method:'POST', headers:{ origin:'https://a.kr', host:'a.kr', 'x-forwarded-for':ip }, body }, res); return out; };
test('차원이 다른 인덱스면 도구만 실패하고 답은 이어 간다', async () => { dim = 1536; script = [use('search_star_stories', { query:'사자자리' }), say('지금은 자료를 못 찾겠어. 조금 뒤에 다시 물어봐 줘!')]; const r = await ask({ question:'사자자리 알려줘' }); assert.equal(r.code, 200); assert.match(r.body.steps[0].result, /쓸 수 없어요/); dim = 768; });
test('벡터DB에 자료를 한 번 넣고 뜻이 가까운 자료로 답한다', async () => {
  script = [use('search_star_stories', { query:'전갈자리 설화 오리온을 쫓는 전갈' }), say('오리온을 쫓던 전갈 이야기야!')]; sent = [];
  const r = await ask({ question:'전갈자리 이야기 들려줘', sign:'전갈자리' }); assert.equal(r.code, 200); assert.equal(r.body.answer, '오리온을 쫓던 전갈 이야기야!'); assert.match(r.body.sources[0].title, /전갈자리/); assert.equal(upserts, 1);
  const back = sent[1].contents; assert.equal(back.at(-2).parts[0].thoughtSignature, 'sig'); assert.equal(back.at(-1).parts[0].functionResponse.id, 'c1'); assert.match(JSON.stringify(back.at(-1)), /가이아/);
  script = [use('search_star_stories', { query:'게자리' }), say('게자리야!')]; await ask({ question:'게자리는?' }); assert.equal(upserts, 1); });
test('도구를 이어서 여러 번 쓴다', async () => { script = [use('find_sign_by_birthday', { month:7, day:23 }), use('get_fortune_rank', { sign:'사자자리' }), use('get_today_sky'), say('너는 사자자리야!')]; const r = await ask({ question:'7월 23일생 오늘 어때?' }); assert.equal(r.body.steps.length, 3); assert.equal(r.body.steps[0].result, '7월 23일은 사자자리'); });
test('말투가 어긋나면 한 번 고쳐 쓴다', async () => { script = [say('사자자리입니다 🌟'), say('사자자리야!')]; const r = await ask({ question:'안녕' }); assert.equal(r.body.answer, '사자자리야!'); assert.equal(r.body.steps.at(-1).tool, '말투 검사하기'); });
test('끝없이 도구만 부르면 멈춘다', async () => { script = Array(9).fill(0).map(() => use('get_today_sky')); assert.equal((await ask({ question:'달?' })).code, 502); });
test('위험한 말은 제미나이로 보내지 않는다', async () => { sent = []; assert.deepEqual((await ask({ question:'죽고 싶어' })).body, { care:true }); assert.equal(sent.length, 0); });
test('사용량 초과를 알린다', async () => { script = [429, 429]; assert.equal((await ask({ question:'달?' })).code, 429); });
test('다른 사이트와 빈 질문은 거절한다', async () => { assert.equal((await ask({ question:' ' })).code, 400); });
test('생일과 별자리가 앱과 같다', () => { const { signBy } = require('../lib/agent.js'), { NAMES } = require('../public/sky.js'), S = require('vm').runInNewContext(require('fs').readFileSync(__dirname + '/../public/data.js', 'utf8') + ';SIGNS'); S.forEach((s, i) => { assert.equal(NAMES[signBy(...s.from)], s.n); const p = new Date(Date.UTC(2025, s.from[0] - 1, s.from[1] - 1)); assert.equal(NAMES[signBy(p.getUTCMonth() + 1, p.getUTCDate())], S[(i + 11) % 12].n); }); });
test('자료 파일이 앱의 내용과 같다', () => { const fs = require('fs'), read = () => ['knowledge','actions','questions','emotions'].map(f => fs.readFileSync(`${__dirname}/../data/${f}.json`, 'utf8')).join(), a = read(); require('child_process').execFileSync('node', [__dirname + '/../scripts/knowledge.js']); assert.equal(read(), a); });

const day = n => new Date(Date.now() + (9 + n * 24) * 36e5).toISOString().slice(0, 10), get = async date => { const out = { head:{} }, res = { setHeader(k, v) { out.head[k] = v; }, status(c) { out.code = c; return res; }, json(o) { out.body = o; } }; await morning({ method:'GET', url:'/api/morning?date=' + date }, res); return out; };
const many = q => ({ parts:q.map((x, i) => ({ functionCall:{ name:'search_actions', args:{ query:x }, id:'s' + i } })) });
const PICK = { bright:'snack', calm:'newway', tired:'early', low:'blanket', tense:'breathe' }, save = (o = {}) => use('save_picks', Object.fromEntries(Object.entries({ ...PICK, ...o }).map(([k, id]) => [k, { id, line:'오늘 달이 밝아서 골라봤어!' }])));
const finds = many(['좋아하는 간식 나눠 먹기 즐거운 기분','평소와 다른 길로 걸어 보기','평소보다 30분 일찍 눕기 피곤이 쌓인 날','폭신한 담요 덮고 쉬기 슬프거나 지친 날','숨 천천히 열 번 쉬기 짜증이나 긴장']);
test('아침 에이전트가 하늘과 카드를 찾아 기분별로 고른다', async () => { script = [use('get_today_sky'), finds, save()]; const r = await get(day(0)); assert.equal(r.code, 200); assert.equal(r.body.picks.tired.id, 'early'); assert.equal(r.body.steps.length, 7); assert.match(r.head['cache-control'], /s-maxage/); sent = []; assert.equal((await get(day(0))).code, 200); assert.equal(sent.length, 0); });
test('찾지 않은 카드나 겹친 카드는 다시 고르게 한다', async () => { sent = []; script = [finds, save({ bright:'made-up', calm:'early' }), save()]; const r = await get(day(1)); assert.equal(r.code, 200); assert.match(JSON.stringify(sent[2].contents.at(-1)), /찾은 카드의 id가 아니야.*겹쳐/); });
test('먼 날짜는 받지 않는다', async () => assert.equal((await get('2020-01-01')).code, 400));
