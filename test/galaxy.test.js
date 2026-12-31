// 가짜 Cloudflare로 은하 그림 서버를 시험한다
const { test, before, after } = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), vm = require('vm'), { spawn } = require('child_process');
const { promptOf, COLOR } = require('../lib/paint.js'), ID = '0123456789abcdef0123456789abcdef', TOK = 'tok_'.repeat(10), JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let cf, mode = 'ok', calls = [], up = {};
const run = env => new Promise(ok => { const p = spawn('node', ['dev.js'], { cwd:__dirname + '/..', env:{ PATH:process.env.PATH, PORT:'0', CLOUDFLARE_BASE:`http://localhost:${cf.address().port}/`, ...env } }); p.stdout.on('data', d => ok({ p, url:String(d).trim() })); });
before(async () => {
  cf = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; calls.push({ url:q.url, auth:q.headers.authorization, b:JSON.parse(b) });
    r.statusCode = { full:429, key:401, bad:500, noseed:JSON.parse(b).seed ? 400 : 200 }[mode] || 200; r.end(JSON.stringify(mode === 'ok' || r.statusCode === 200 && mode === 'noseed' ? { success:true, result:{ image:JPG.toString('base64') } } : mode === 'junk' ? { result:{ image:'aGk=' } } : { errors:[{ code:1 }] })); });
  await new Promise(ok => cf.listen(0, ok)); const env = { CLOUDFLARE_ACCOUNT_ID:ID, CLOUDFLARE_API_TOKEN:TOK };
  up = { a:await run(env), b:await run(env), none:await run({}), messy:await run({ CLOUDFLARE_ACCOUNT_ID:`https://dash.cloudflare.com/${ID}/ai`, CLOUDFLARE_API_TOKEN:`curl "https://api.cloudflare.com/client/v4/user/tokens/verify" \\\n  -H "Authorization: Bearer ${TOK}"` }), wrong:await run({ CLOUDFLARE_ACCOUNT_ID:ID, CLOUDFLARE_API_TOKEN:'••••토큰' }) };
});
after(() => { Object.values(up).forEach(x => x.p.kill()); cf.close(); });
const ask = (s, body, ip = '1', origin = up[s].url) => fetch(up[s].url + '/api/galaxy', { method:'POST', headers:{ 'content-type':'application/json', origin, 'x-forwarded-for':ip }, body:JSON.stringify(body) }), ok = { colors:['#FFC302', '#809DF0'], seed:7 };
test('앱의 모든 감정 색을 안다', () => { const E = vm.runInNewContext(fs.readFileSync(__dirname + '/../public/data.js', 'utf8') + ';EMOS'); assert.deepEqual(Object.keys(COLOR).sort(), [...E].map(e => e.c).sort()); for (const e of E) assert.equal(COLOR[e.c][1], e.shape); });
test('색만 그림 AI로 보내고 그림을 돌려준다', async () => { calls = []; const r = await ask('a', { ...ok, text:'비밀 일기' }); assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.deepEqual(Buffer.from(await r.arrayBuffer()), JPG);
  assert.equal(calls[0].url, '/accounts/' + ID + '/ai/run/@cf/black-forest-labs/flux-1-schnell'); assert.equal(calls[0].auth, 'Bearer ' + TOK); assert.deepEqual(Object.keys(calls[0].b).sort(), ['prompt', 'seed', 'steps']); assert.match(calls[0].b.prompt, /galaxy.*warm gold.*cornflower blue/); assert.ok(!JSON.stringify(calls[0].b).includes('비밀')); });
test('목록에 없는 색, 글, 그림 번호는 받지 않는다', async () => { calls = []; for (const b of [{ colors:['cat'], seed:1 }, { colors:['toString'], seed:1 }, { colors:[], seed:1 }, { colors:Array(5).fill('#FFC302'), seed:1 }, { colors:'#FFC302', seed:1 }, { colors:['#FFC302'], seed:'x' }, null]) assert.equal((await ask('a', b, '2')).status, 400); assert.equal(calls.length, 0); assert.ok(promptOf(Array(4).fill('#FFFFFF')).length < 2048); });
test('다른 사이트와 키 없는 서버는 막는다', async () => { calls = []; assert.equal((await ask('a', ok, '3', 'https://evil.example')).status, 403); assert.equal((await ask('none', ok)).status, 403); assert.equal((await fetch(up.a.url + '/api/galaxy')).status, 405); assert.equal(calls.length, 0); });
test('한 사람이 1분에 10장을 넘기지 못한다', async () => { calls = []; const s = []; for (let i = 0; i < 12; i++) s.push((await ask('a', ok, '4')).status); assert.deepEqual(s.slice(9), [200, 429, 429]); assert.equal(calls.length, 10); });
test('이상한 답은 502, 키가 틀리면 503', async () => { mode = 'junk'; assert.equal((await ask('b', ok)).status, 502); mode = 'bad'; assert.equal((await ask('b', ok)).status, 502); mode = 'key'; assert.equal((await ask('b', ok)).status, 503); });
test('무료 한도가 끝나면 429를 주고 잠시 다시 묻지 않는다', async () => { mode = 'full'; calls = []; assert.equal((await ask('b', ok, '9')).status, 429); mode = 'ok'; assert.equal((await ask('b', ok, '9')).status, 429); assert.equal(calls.length, 1); });
test('값에 다른 글자가 섞여도 필요한 것만 골라 쓴다', async () => { mode = 'ok'; calls = []; assert.equal((await ask('messy', ok)).status, 200); assert.equal(calls[0].auth, 'Bearer ' + TOK); assert.ok(calls[0].url.includes(`/${ID}/`)); });
test('토큰이 아예 아니면 이유를 알려 준다', async () => { const r = await ask('wrong', ok); assert.equal(r.status, 503); assert.equal((await r.json()).why, 'token_format'); });
test('그림 번호를 받지 않으면 빼고 다시 부탁한다', async () => { mode = 'noseed'; calls = []; assert.equal((await ask('messy', ok)).status, 200); assert.equal(calls.length, 3); mode = 'ok'; });
test('같은 감정도 번호마다 다른 모양을 부탁한다', () => { const S = new Set(); for (let i = 1; i <= 300; i++) S.add(promptOf(['#FFC302'], i * 7919)); assert.ok(S.size > 100, String(S.size)); });
test('잠깐 거절되면 다시 부탁한다', async () => { mode = 'bad'; calls = []; setTimeout(() => mode = 'ok', 300); assert.equal((await ask('messy', ok, '20')).status, 200); assert.equal(calls.length, 2); });
test('하트 은하는 기울이지 않는다', () => { for (let i = 1; i < 200; i++) assert.match(promptOf(['#FFB0C0'], i), /seen face-on/); });
