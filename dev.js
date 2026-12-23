// 내 컴퓨터에서 시험하는 서버: node dev.js 를 실행하고 http://localhost:3000 을 연다. 배포할 때는 쓰지 않는다.
const http = require('http'), fs = require('fs'), path = require('path');
if (fs.existsSync('.env')) process.loadEnvFile('.env');
const TYPE = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.webp':'image/webp', '.png':'image/png', '.txt':'text/plain; charset=utf-8' }, ROOT = path.join(__dirname, 'public');
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  res.status = c => { res.statusCode = c; return res; }; res.json = o => { res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); };
  const api = /^\/api\/(status|fortune|morning|ask|talk|galaxy|weather|events)$/.exec(p);
  if (api) { let b = ''; for await (const c of req) if ((b += c).length > 1e5) return res.status(413).end(); try { req.body = JSON.parse(b || 'null'); } catch { req.body = null; } return require('./api/' + api[1] + '.js')(req, res); }
  const f = path.join(ROOT, p === '/' ? 'index.html' : p); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return res.status(404).end('없는 주소예요');
  res.setHeader('content-type', TYPE[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
server.listen(process.env.PORT || 3000, () => console.log('http://localhost:' + server.address().port));
