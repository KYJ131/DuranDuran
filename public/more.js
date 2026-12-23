// 넓힌 기능: 오늘 밤하늘(운세 탭), 친구 별(일기 탭), 엽서와 포스터, 안내, 비슷했던 날. app.js보다 먼저 읽고, 앱의 VIEWS와 ACT에 합쳐진다.
const FACE = { joy:'읽는 나까지 웃음이 났어!', flutter:'내 꼬리까지 간질간질해!', surprise:'정말 깜짝 놀랐겠다!', envy:'그런 마음이 들 때도 있지.', plain:'잔잔한 하루도 참 소중해.', sad:'많이 속상했겠다. 옆에 있을게.', pity:'아쉬운 만큼 애썼다는 뜻이야.', tired:'오늘 정말 수고 많았어.', worry:'천천히 생각해도 괜찮아.', annoy:'그럴 만했어. 답답했겠다.', angry:'화날 만했네. 말해줘서 고마워.', gross:'찜찜했겠다. 여기에 털어 버리자.', fear:'무서웠겠다. 이제 괜찮아.' };
const MOODLINE = { bright:'요즘 네 별이 반짝여서', calm:'요즘 네 하늘이 잔잔해서', tired:'요즘 조금 지쳐 보여서', low:'요즘 마음이 가라앉아 보여서', tense:'요즘 마음이 바빠 보여서' };
const skipSad = { test:t => DANGER.test(t) };

// 아침: 기분별로 고른 행동 가운데 내 기분에 맞는 것을 휴대폰이 정한다. 서버에는 날짜만 보낸다
async function pickAct() {
  const p = S.profile, d = today(); if (!p || p.act?.d===d) return;
  const m = Memory.mood(Object.values(S.entries), d), r = rng('act'+d+p.sign), pool = ACTIONS.filter(a => a.m.split(' ').includes(m) && a.t!==p.act?.t);
  let a = pool[r()*pool.length|0], line = `${MOODLINE[m]} 골라봤어.`, steps = null, src = null;
  if (GEM.ask && !p.noai) try { const x = await fetch('/api/morning?date='+d, { signal:AbortSignal.timeout(40000) }), o = x.ok && await x.json(), k = o?.picks?.[m], c = k && ACTIONS.find(y => y.id===k.id); if (c) { a = c; line = str(k.line,90) || line; steps = o.steps?.slice(0,10); src = o.sky; } } catch {}
  if (!S.profile || S.profile.act?.d===d) return;
  S.profile = { ...S.profile, act:{ d, t:a.t, line, done:null, ...(steps ? { steps, sky:str(src,60) } : {}) } }; Store.profile(S.profile); if (S.view==='card') keepScroll();
}
const actToday = () => S.profile?.act?.d===today() ? S.profile.act : null;

/* ---------- 여러 화면이 함께 쓰는 조각 ---------- */
const seg = on => { const l = on==='diary' || on==='friends' ? [['diary','내 은하'],['friends','친구 별']] : [['fortune','운세'],['tonight','밤하늘']]; return `<div class="kinds seg" role="group" aria-label="보기">${l.map(([a,t]) => `<button data-a="${a}" aria-pressed="${a===on}">${t}</button>`).join('')}</div>`; };
const cityBar = t => `<div class="citybar"><label for="ct">${t}</label><select class="fld" id="ct">${Object.keys(Sky.CITY).map(k => `<option ${k===(S.profile.city || '서울')?'selected':''}>${k}</option>`).join('')}</select></div>`;
// 마이에 보이는 하루의 순서: 운세, 행운의 행동, 일기
function flow() {
  const a = actToday(), wrote = !!S.entries[today()], open = opened(), did = open && !!a?.done, now = !open ? 0 : wrote ? 3 : did ? 2 : 1;
  const say = !open ? '우물에서 오늘의 운세를 떠와요' : wrote ? '오늘의 별을 채웠어요' : a ? esc(a.t) : '행운의 행동을 해봐요';
  return `<p class="say next">${say}</p><ol class="flow" aria-label="오늘의 순서">${[[open ? 'card' : 'home','운세'],[open ? 'act-ask' : 'home','행운의 행동'],['diary','일기']].map(([k,t],i) => { const ok = [open,did,wrote][i]; return `<li class="${ok?'ok':''} ${i===now?'on':''}"><button data-a="${k}" ${i===now?'aria-current="step"':''}>${cstar('currentColor')}<span>${t}</span><small>${ok ? '완료' : i===1 && open ? '오늘 안에' : i===now ? '지금' : '다음'}</small></button></li>`; }).join('')}</ol>`;
}
async function saveIcs(name, id, title, note, from, mins, alarm) { const f = d => d.toISOString().replace(/[-:]|\.\d+/g,''), x = s => s.replace(/[\\,;]/g, c => '\\'+c);
  const t = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//duranduran//KO','BEGIN:VEVENT',`UID:${id}@duranduran`,`DTSTAMP:${f(new Date())}`,`DTSTART:${f(from)}`,`DTEND:${f(new Date(+from+mins*6e4))}`,`SUMMARY:${x(title)}`,`DESCRIPTION:${x(note)}`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:${x(title)}`,`TRIGGER:${alarm}`,'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
  try { await canSave.save({ filename:name, data:new Blob([t],{ type:'text/calendar;charset=utf-8' }) }); } catch { toast('저장하지 않았어요. 필요하면 다시 눌러주세요.'); } }

// 일기를 쓴 뒤: 비슷했던 날 떠올리기
function recall(e) {
  if (!e || skipSad.test(e.text)) return ''; const r = Memory.similar(Object.values(entries()), e, skipSad); if (!r) return '';
  const p = r.entry, d = day(p.date), name = `${d.getMonth()+1}월 ${d.getDate()}일`, up = i => Memory.UP[i] > 0, lead = EM(p.emos[0]).n, same = r.topics[0] || r.words[0];
  const say = up(p.emos[0]) ? `${name}에도 비슷한 이야기가 있었어. 그날은 '${lead}' 별이 떴더라!` : r.after ? `${name}에도 비슷한 날이 있었어. 그런데 ${r.after.days===1?'다음 날':r.after.days===2?'이틀 뒤':'사흘 뒤'}엔 '${EM(r.after.entry.emos[0]).n}' 별이 떴더라.` : `${name}에도 이런 날이 있었어. 그날도 잘 지나왔네.`;
  return `<div class="bubble mem"><p>${say}${p.did ? ` 그날은 '${esc(p.did)}'도 해냈고!` : ''}</p><p class="why">${same ? `둘 다 '${esc(same)}' 이야기` : ''}${same && r.emos[0] ? ' · ' : ''}${r.emos[0] ? `같은 감정 '${EM(r.emos[0]).n}'` : ''}</p><button class="lnk" data-a="day" data-v="${p.date}">그날의 일기 보기</button></div>`;
}

/* ---------- 두란이와 이야기하며 쓰기 ---------- */
// 서버의 일기 에이전트가 되묻고 초안을 쓴다. 이 방식을 고른 날의 대화만 보낸다. AI를 쓸 수 없으면 휴대폰에 있는 질문으로 이어 간다
const talks = () => GEM.ask && !S.profile?.noai;
const HEAR = { bright:['신났겠다!','나까지 웃음이 나네!'], calm:['그랬구나.','응, 듣고 있어.'], tired:['많이 지쳤겠다.','정말 애썼네.'], low:['속상했겠다.','옆에서 듣고 있을게.'], tense:['답답했겠다.','그럴 만했어.'] };
const KIND = { joy:'bright', flutter:'bright', surprise:'bright', envy:'low', plain:'calm', sad:'low', pity:'low', tired:'tired', worry:'tense', annoy:'tense', angry:'tense', gross:'tense', fear:'tense' };
const talkMine = t => t.log.filter(m => m.me);
function talkOpen() {
  const w = S.w, now = w.date===today(); if (S.talk?.date!==w.date) S.talk = { date:w.date, log:[{ text:now ? ['오늘 하루 중에 뭐가 제일 기억나?','오늘은 어떤 하루였어? 한 장면만 들려줘.','오늘 하루, 어디서부터 이야기해 볼까?'][day(w.date).getDate()%3] : '그날은 뭐가 제일 기억나?' }] }; draw('talk');
}
function talkHere(t, done) { // 휴대폰 안에서: 준비된 질문을 고르거나, 한 말을 그대로 모은다
  const mine = talkMine(t).map(m => m.text), all = mine.join(' '), emos = guess(Memory.plainText(all)), k = KIND[emos[0]];
  const still = Memory.stuck(mine); if (done || still || mine.length>=4) return { say:still && !done ? '그럼 여기까지만 물어볼게. 네가 한 말을 모아봤어!' : '네가 한 말을 그대로 모아봤어. 마음에 들게 고쳐줘!', draft:{ text:Memory.gather(mine), emos }, plain:true };
  const used = t.log.map(m => m.text).join(' '), l = QUESTIONS.filter(q => q.m.split(' ').includes(k) && !used.includes(q.q)), q = l[Math.random()*l.length|0] || QUESTIONS[35]; return { say:`${HEAR[k][mine.length%2]} ${q.q}` };
}
// 이야기 기록: 숫자와 결과만 남긴다. 무슨 말을 했는지, 초안에 뭐라고 적혔는지는 넣지 않는다
// d 날짜, q 되물은 횟수, t 쓴 도구 수, r 초안을 돌려보낸 횟수, f 끊긴 횟수, h 1이면 AI 없이, o 결과(talk 이야기만, draft 초안까지, same 그대로, fix 고쳐서, own 직접 씀), c 고친 비율(%), l 늘거나 준 길이(%)
function talkLog(t, o) {
  const p = S.profile; if (!p) return; Object.assign(t.rec ||= { id:Date.now(), d:t.date, q:0, t:0, r:0, f:0, h:talks() ? 0 : 1, o:'talk' }, o);
  S.profile = { ...p, tlog:[...(p.tlog||[]).filter(x => x.id!==t.rec.id), { ...t.rec }].slice(-60) }; Store.profile(S.profile);
}
function talkDone(e) { // 일기를 저장할 때: 두란이의 초안을 얼마나 고쳤는지 센다
  const t = S.talk; if (t?.date!==e.date || !t.rec) return; const d = t.used?.text; S.talk = null;
  if (!d) return talkLog(t, { o:'own' }); const c = Math.round(Memory.changed(d, e.text)*100); talkLog(t, { o:c ? 'fix' : 'same', c, l:Math.round((e.text.length/d.length-1)*100) });
}
// 다음 이야기에 쓰는 신호: 최근 초안 세 편을 줄여 썼는지, 늘려 썼는지
const talkLike = () => { const l = (S.profile.tlog||[]).filter(x => !x.h && typeof x.l==='number').slice(-3), a = l.reduce((s,x) => s+x.l, 0)/(l.length||1); return a<=-20 ? 'short' : a>=30 ? 'long' : ''; };
async function talkSay(q, done) {
  const t = S.talk; if (!t || t.busy) return; q = (q||'').trim().slice(0,500); if (!q && !done) return;
  t.log = t.log.filter(m => !m.fail); if (q) t.log.push({ me:true, text:q }); if (!talkMine(t).length) return;
  if (DANGER.test(talkMine(t).map(m => m.text).join(' '))) { t.log.push({ care:true }); return drawTalk(); } // 힘든 마음은 보내지 않고 바로 안내한다
  t.busy = true; drawTalk(); let r = null, busy = false;
  if (talks()) try { const a = actToday(), x = await fetch('/api/talk', { method:'POST', headers:{ 'content-type':'application/json' }, body:JSON.stringify({ messages:t.log.filter(m => m.text).map(m => ({ me:!!m.me, text:m.text+(m.draft ? ` (초안: ${m.draft.text})` : '') })), date:t.date, sign:signOf(S.profile.sign).n, act:t.date===today() && a ? a.t : '', finish:!!done, like:talkLike() }), signal:AbortSignal.timeout(58000) }); busy = x.status===429; r = x.ok ? await x.json() : null; } catch {}
  else { await new Promise(ok => setTimeout(ok, still() ? 100 : 800)); r = talkHere(t, done); }
  t.busy = false; if (S.talk!==t) return; const cut = !r; if (!r && done) r = talkHere(t, true);
  const d = r?.draft && str(r.draft.text,1500) ? { text:str(r.draft.text,1500), emos:(Array.isArray(r.draft.emos) ? r.draft.emos : []).filter(i => EMOS.some(e => e.id===i)).slice(0,4) } : null; if (d && !d.emos.length) d.emos = ['plain'];
  t.log.push(r?.care ? { care:true } : r?.say ? { text:str(r.say,300), draft:d, steps:Array.isArray(r.steps) ? r.steps : [] } : { fail:true, text:busy ? '지금은 이야기하는 친구가 많아. 잠시 뒤에 다시 말해줘!' : '별빛이 잠깐 끊겼나 봐. 다시 들려줄래?' });
  const R = t.rec || {}, say = r?.say && !r.care; if (!r?.care) talkLog(t, { q:(R.q||0)+(say && !d ? 1 : 0), t:(R.t||0)+(r?.steps||[]).filter(x => /찾기|떠올리기/.test(x.tool)).length, r:(R.r||0)+(+r?.redo||0), f:(R.f||0)+(cut?1:0), ...(d ? { o:'draft' } : {}) });
  if (S.view==='talk') drawTalk();
}
const drawTalk = () => { const f = document.activeElement?.id==='tk'; shown = null; draw('talk'); V.classList.remove('enter'); V.scrollTop = V.scrollHeight; if (f) $('#tk').focus({ preventScroll:true }); };
const draftCard = (m,i,t) => { const steps = t.log.slice(0,i+1).flatMap(x => x.steps||[]); return `<section class="card pearl draftc"><h2>${nice(t.date)}</h2><p>${esc(m.draft.text)}</p><p class="why">${m.draft.emos.map(e => '#'+EM(e).n).join(' ')}</p><div class="row"><button class="btn ink" data-a="talk-ok" data-v="${i}">이대로 쓸래</button><button class="btn" data-a="talk-fix" data-v="${i}">고쳐 쓸래</button></div></section>${steps.length ? `<details><summary>두란이가 정리한 과정</summary><ol>${steps.map(x => `<li><b>${esc(str(x.tool,40))}</b><span>${esc(str(x.result,160))}</span></li>`).join('')}</ol></details>` : ''}`; };

// 월말 편지: 휴대폰 안에서 한 달을 훑어보고 쓴다
function letterOf(list, ym) {
  const m = Memory.month(list, skipSad), n = list.length, q = t => { const s = t.split(/(?<=[.!?])\s/)[0]; return s.length>34 ? s.slice(0,33)+'…' : s.replace(/[.]$/,''); };
  const flow = m.trend>.8 ? '뒤로 갈수록 밝은 별이 늘어났더라. 보고 있는데 나도 신이 났어.' : m.trend<-.8 ? '뒤로 갈수록 조금 지쳐 보였어. 다음 달엔 쉬어 가는 날도 만들자.' : '반짝이는 날도, 흐린 날도 고르게 떠 있었어. 그래서 더 예쁜 하늘이야.';
  const b = m.bright, bd = b && day(b.date);
  return { ym, n, title:m.topic ? `${m.topic[0]} 이야기가 많았던 ${+ym.slice(5)}월` : `${m.emos.length}가지 감정이 모인 달`, care:list.some(e => DANGER.test(e.text)),
    text:[`이번 달엔 별을 ${n}개 채웠어. 가장 자주 떠오른 감정은 ${m.emos.slice(0,3).map(([i,k]) => `'${EM(i).n}' ${k}번`).join(', ')}이야.`, n>3 ? flow : '', b ? `나는 ${bd.getMonth()+1}월 ${bd.getDate()}일이 기억에 남아. "${q(b.text)}"라고 적은 날 말이야.` : '', m.did ? `행운의 행동도 ${m.did}번이나 해냈어. 정말 멋져!` : '', '기록해 줘서 고마워. 다음 달에도 은하수에서 기다릴게!'].filter(Boolean).join('\n\n') };
}

/* ---------- 친구 별 ---------- */
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''), un64 = s => new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0)));
function myCode() { // 이름, 별자리, 이번 달 대표 감정, 별 개수만 담는다
  const p = S.profile, l = Object.values(S.entries).filter(e => e.date.startsWith(today().slice(0,7))), c = {}; l.forEach(e => c[e.emos[0]] = (c[e.emos[0]]||0)+1);
  const top = Object.entries(c).sort((a,b) => b[1]-a[1])[0]?.[0]; if (!p.fid) { p.fid = Array.from(crypto.getRandomValues(new Uint8Array(5)), x => x.toString(36).padStart(2,'0')).join(''); Store.profile(p); }
  return 'D1' + b64(JSON.stringify([p.fid, p.name, SIGNS.findIndex(s => s.id===p.sign), top ? EMOS.findIndex(e => e.id===top) : -1, l.length, today().slice(0,7)]));
}
function readCode(t) { try { const m = /D1([\w-]{20,400})/.exec(t), [id,n,s,e,c,y] = JSON.parse(un64(m[1])); if (!/^[a-z0-9]{6,20}$/.test(id) || typeof n!=='string' || !n.trim() || !SIGNS[s] || !(e===-1 || EMOS[e]) || !Number.isInteger(c) || c<0 || c>31 || !/^\d{4}-\d\d$/.test(y)) return null; return { id, n:n.trim().slice(0,12), s:SIGNS[s].id, e:e<0 ? '' : EMOS[e].id, c, y }; } catch { return null; } }
function addFriend(f) {
  const p = S.profile, l = p.friends || []; if (f.id===p.fid) return toast('내 별이에요. 친구에게 보내주세요.');
  if (l.length>=11 && !l.some(x => x.id===f.id)) return toast('친구 별은 11개까지 이을 수 있어요. 먼저 하나를 지워주세요.');
  S.profile = { ...p, friends:[...l.filter(x => x.id!==f.id), f] }; Store.profile(S.profile).then(told); draw('friends'); toast(`${f.n}님의 별을 이었어요.`);
}
const offer = f => modal(`<h1>${esc(f.n)}님의 별이 도착했어요</h1><p>${signOf(f.s).n}${f.e ? `, 요즘은 '${EM(f.e).n}' 별이 많아요.` : '예요.'} 내 별자리에 이을까요?</p><button class="btn ink" data-a="f-yes">잇기</button><button class="btn" data-a="shut">나중에</button>`);
const ELEM = ['불','흙','바람','물'], el = id => SIGNS.findIndex(s => s.id===id)%4;
const PAIR = { same:'둘 다 {a}의 별자리예요. 말하지 않아도 속도가 비슷해요.', '02':'불과 바람이 만났어요. 함께 있으면 이야기가 끝없이 이어져요.', '13':'흙과 물이 만났어요. 조용히 곁에 있어도 마음이 편해져요.', '01':'불이 흙을 만났어요. 한쪽은 시작하고, 한쪽은 끝까지 챙겨요.', '03':'불과 물이 만났어요. 서로 달라서 배울 것이 많아요.', '12':'흙과 바람이 만났어요. 엉뚱한 생각을 진짜로 만드는 사이예요.', '23':'바람과 물이 만났어요. 생각과 마음을 나눠 가져요.' };
const pair = (a,b) => { const x = el(a), y = el(b); return (x===y ? PAIR.same : PAIR[[x,y].sort().join('')]).replace('{a}', ELEM[x]); };
function web(me, l) { // 내 별을 한가운데 두고 가까운 별끼리 잇는다
  const pts = [{ x:180, y:165, n:me.name, e:me.e, c:me.c, me:true }]; l.forEach((f,i) => { const r = rng(f.id), a = i*2.4+r()*.5, q = 74+i*7.5+r()*14; pts.push({ x:180+Math.cos(a)*q*1.08, y:165+Math.sin(a)*q*.92, n:f.n, e:f.e, c:f.c, id:f.id }); });
  const inTree = [0], lines = []; while (inTree.length<pts.length) { let b = null; for (const i of inTree) pts.forEach((p,k) => { if (inTree.includes(k)) return; const d = Math.hypot(p.x-pts[i].x, p.y-pts[i].y); if (!b || d<b[2]) b = [i,k,d]; }); lines.push(b); inTree.push(b[1]); }
  return `<div class="web"><svg viewBox="0 0 360 330" aria-hidden="true">${lines.map(([a,b]) => `<line x1="${pts[a].x}" y1="${pts[a].y}" x2="${pts[b].x}" y2="${pts[b].y}"/>`).join('')}${pts.map(p => `<path d="${S4}" transform="translate(${p.x} ${p.y}) scale(${(p.me?1.9:1.2)+Math.min(p.c,31)/45})" fill="${p.e ? EM(p.e).c : '#ffffff'}" ${p.e==='fear'?'stroke="#a58cf0" stroke-width=".8"':''}/>`).join('')}</svg>${pts.map(p => p.me ? `<span style="left:${p.x/3.6}%;top:${(p.y+30)/3.3}%">나</span>` : `<button data-a="friend" data-v="${p.id}" style="left:${p.x/3.6}%;top:${p.y/3.3}%">${esc(p.n)}</button>`).join('')}</div>`;
}

/* ---------- 화면 ---------- */
const INFO = () => { const cloud = !!askClaude, g = GEM.on; return [
  ['직접 쓴 일기는 휴대폰 안에서만 읽어요', '두란이가 감정을 추천하고, 비슷했던 날을 떠올리고, 월말 편지를 쓰는 일은 모두 이 기기 안에서 해요. 직접 쓴 일기와 저장한 일기는 AI에게 보내지 않아요.', g && GEM.ask ? '"두란이와 이야기하며 쓰기"를 고르면 그때 나눈 대화와 초안, 날짜, 내 별자리, 오늘 행운의 행동, 지난 초안을 줄여 썼는지 늘려 썼는지를 구글 제미나이로 보내요. 두란이가 되묻고 일기 초안을 쓰는 데만 쓰고, 앱은 대화를 저장하지 않고 횟수와 결과만 이 앱의 내 기록에 남겨요. 구글은 서비스를 개선하는 데 쓰거나 사람이 읽을 수 있어요.' : '"두란이와 이야기하며 쓰기"는 지금 AI 없이 준비된 질문으로 이야기해요. 대화는 기기 밖으로 나가지 않아요.'],
  ['AI가 하는 일', cloud ? '운세 문구를 Claude가 써요. 날짜와 내 별자리만 보내요.' : g ? `구글 제미나이가 운세 문구를 쓰고 행운의 행동 후보를 골라요. 운세에는 날짜와 별자리, 행동에는 날짜만 보내요. 여러 후보 중 내 기분에 맞는 것은 휴대폰이 골라요.${GEM.ask ? '\n\n별자리 이야기에서 두란이에게 물어볼 때는 적은 질문과 그 대화, 내 별자리도 제미나이로 보내요. 구글이 서비스를 개선하는 데 쓰거나 사람이 읽을 수 있으니 이름이나 비밀은 적지 마세요. 앱은 대화를 저장하지 않아요.' : ''}` : '지금은 AI가 연결되지 않아 준비된 문구로 보여드려요.', ...(Photo.ready ? ['하루의 은하는 이미지 생성 AI인 FLUX가 그려요. 고른 감정의 색만 Cloudflare로 보내고, 일기 글과 이름은 보내지 않아요. 받은 그림은 이 기기에 저장돼요. 실제로 있는 은하의 사진은 아니에요.'] : []), '내 정보의 "AI 기능 쓰기"를 끄면 AI를 쓰지 않아요. AI가 쓴 글은 틀릴 수 있어요.'],
  ['일기가 저장되는 곳', Store.cloud ? '내 계정의 개인 공간에 저장돼요. 앱을 공유해도 다른 사람에게는 내 일기가 보이지 않아요.' : '이 브라우저에만 저장돼요. 브라우저 기록을 지우거나 기기를 바꾸면 사라지니, 가끔 "일기 내보내기"로 보관하세요. 같은 브라우저를 쓰는 사람은 일기를 볼 수 있어요.'],
  ['친구에게 보이는 것', '내 별을 보내면 이름, 별자리, 이번 달 대표 감정, 별 개수만 담겨요. 일기는 담기지 않아요.'],
  ['운세와 밤하늘', '순위는 그날 정오의 달과 행성 위치에 앱이 정한 점수를 매겨 정해요. 과학적 근거는 없으니 재미로 봐주세요. 밤하늘은 고른 도시의 지금 시각에 맞춰 계산해요. 높이와 방향은 어림한 그림이고, 날씨와 불빛에 따라 안 보일 수 있어요. 은하수와 별자리 선은 또렷하게 그렸고, 낮이나 흐린 날에도 열두 별자리와 밝은 별은 보이게 했어요. 별똥별은 꾸밈이에요. "하늘로 들기"는 휴대폰의 방향 센서를 쓰고, 센서 값은 휴대폰 밖으로 나가지 않아요. 나침반이라 가까운 자석이나 쇠붙이에 따라 어긋날 수 있는데, 화면을 옆으로 밀면 맞출 수 있어요. 유성우가 가장 많은 시각은 해마다 조금 달라요.'],
  ['마음이 많이 힘들 때', '혼자 견디지 말고 가까운 사람이나 자살예방 상담전화 109에 이야기해 주세요. 24시간 열려 있어요. 지금 위험하다면 119에 전화하세요.'],
  ['쓰인 것', `천체 위치 계산: Astronomy Engine (MIT)\n별과 별자리 선, 은하수: d3-celestial (© 2015 Olaf Frohn, BSD 3-Clause)\n날씨: MET Norway (CC BY 4.0, 필요한 값만 골라 씀)\n하늘 소식: 한국천문연구원 천문현상 정보\n${Photo.ready ? '은하 그림: FLUX.1 [schnell] (Black Forest Labs), Cloudflare Workers AI\n' : ''}글씨체: 함렛, IBM 플렉스 산스 KR (SIL 오픈 폰트 라이선스)`] ]; };

const PLC = { moon:'#fff3cf', mercury:'#cfc6bd', venus:'#fff0b8', mars:'#ff8f66', jupiter:'#f3c79a', saturn:'#ecd58c' }, PLN = { moon:'달', mercury:'수성', venus:'금성', mars:'화성', jupiter:'목성', saturn:'토성' };
const hourOf = h => { const m = Math.round(h%1*60); return when(h%24|0) + (m ? ` ${m}분` : ''); }, when = h => `${h<5 ? h===0 ? '밤' : '새벽' : h<11 ? '아침' : h<17 ? '낮' : h<21 ? '저녁' : '밤'} ${h%12||12}시`;
const nightDay = () => { const d = new Date(); if (d.getHours()<6) d.setDate(d.getDate()-1); return ymd(d); }; // 하늘의 하루는 아침 6시에 시작해 다음 날 아침 6시(30)에 끝난다
const nowHour = () => { const d = new Date(), h = d.getHours()+d.getMinutes()/60+d.getSeconds()/3600; return h<6 ? h+24 : h; };
const GAZE = [['북',0],['동',90],['남',180],['서',270]], eastOf = a => ['북','북동','동','남동','남','남서','서','북서'][Math.round(a/45)%8];
const highOf = a => a>60 ? '머리 위' : a>30 ? '중간 높이' : '낮은 곳';
function moonOf(p, r) { const wax = p<180, q = wax ? p : 360-p, rx = Math.abs(Math.cos(q*Math.PI/180))*r; return `<circle r="${r}" fill="#4c4668"/><path transform="scale(${wax?1:-1} 1)" d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${q>90?1:0} 0 ${-r}z" fill="#fff3cf"/><g fill="#d9c79a" opacity=".45"><circle cx="${-r*.25}" cy="${-r*.3}" r="${r*.17}"/><circle cx="${r*.3}" cy="${r*.1}" r="${r*.22}"/><circle cx="${-r*.2}" cy="${r*.42}" r="${r*.12}"/></g>`; }
function wheel(sk, my) { // 별점의 열두 칸과 오늘 달, 행성이 있는 자리
  const P = (a,r) => { const t = (180-a)*Math.PI/180; return [Math.cos(t)*r, Math.sin(t)*r].map(v => v.toFixed(1)); }, arc = (a,b,r1,r2) => { const [x1,y1] = P(a,r1), [x2,y2] = P(b,r1), [x3,y3] = P(b,r2), [x4,y4] = P(a,r2); return `M${x1} ${y1}A${r1} ${r1} 0 0 0 ${x2} ${y2}L${x3} ${y3}A${r2} ${r2} 0 0 1 ${x4} ${y4}z`; };
  const mi = SIGNS.findIndex(s => s.id===my.id), used = [], pl = Object.keys(PLC).map(k => { let r = 74; while (used.some(u => Math.abs(((u[0]-sk.at[k]+540)%360)-180)<17 && u[1]===r)) r -= 23; used.push([sk.at[k],r]); return [k, ...P(sk.at[k],r), ...P(sk.at[k],97)]; });
  return `<svg class="wheel" viewBox="-142 -142 284 284" role="img" aria-label="${Object.keys(PLC).map(k => `${PLN[k]}은 ${sk.signs[k]} 칸`).join(', ')}">${SIGNS.map((s,i) => { const [x,y] = P(i*30+15,118); return `<path class="${i===mi?'me1':''}" d="${arc(i*30+.6,i*30+29.4,138,98)}"/><g class="gl2 ${i===mi?'me1':''}" transform="translate(${x-11} ${y-11}) scale(.92)"><path d="${s.g}"/></g>`; }).join('')}<circle class="in" r="97"/>${pl.map(([k,x,y,a,b]) => `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${PLC[k]}"/><g transform="translate(${x} ${y})">${k==='moon' ? moonOf((sk.at.moon-sk.at.sun+360)%360,9) : `<circle r="5" fill="${PLC[k]}"/>`}<text y="${k==='moon'?20:16}">${PLN[k]}</text></g>`).join('')}</svg>`;
}
// 두란이는 제자리에서 팔을 살짝 들고 한마디 한다
let sayT; function skySay(t) { const g = $('.gaze'), b = $('#say'); if (!g || !b) return; clearTimeout(sayT); b.textContent = t; b.hidden = false; g.classList.add('point'); sayT = setTimeout(() => { g.classList.remove('point'); b.hidden = true; }, 3400); }
const skyWord = (x, up) => { const c = x.n.charCodeAt(x.n.length-1)-44032, end = c>=0 && c%28; return !up ? `${x.n}${end ? '은' : '는'} 지금 안 보여.` : x.k===S.profile.sign ? '저기 네 별자리야!' : `저기 ${x.n}${end ? '이야' : '야'}!`; };
// 휴대폰 들고 보기: 방향 센서로 휴대폰이 향한 쪽의 하늘을 보여 준다. 센서 값은 휴대폰 밖으로 나가지 않는다
const Tilt = { on:false, fix:0, base:null, got:0 }, DECL = -8.6; // 한국에서는 나침반이 진짜 북쪽보다 약 8.6도 서쪽을 가리킨다
const canTilt = () => 'DeviceOrientationEvent' in self && matchMedia('(pointer:coarse)').matches;
function tiltRead(e) {
  if (!Tilt.on || e.alpha===null || e.beta===null) return; let a = e.alpha; const ios = typeof e.webkitCompassHeading==='number';
  if (ios) { if (e.webkitCompassAccuracy<0 && Tilt.base===null) return; const flat = Math.abs(e.beta)<55 && Math.abs(e.gamma)<35, d = (360-e.webkitCompassHeading-a+720)%360; if (Tilt.base===null) Tilt.base = d; else if (flat) Tilt.base += (((d-Tilt.base+540)%360)-180)*.06; a += Tilt.base; } // 아이폰은 나침반 값으로 북쪽을 맞춘다
  else if (e.type==='deviceorientation' && (Tilt.abs || !e.absolute)) return;
  if (e.type==='deviceorientationabsolute') Tilt.abs = true; Tilt.got++; S.sky?.aim(Night.aim(a, e.beta, e.gamma, screen.orientation?.angle ?? self.orientation ?? 0, DECL+Tilt.fix));
}
async function tiltOn() {
  if (Tilt.on) return; try { if (DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission()!=='granted') return toast('움직임과 방향 사용을 허용해야 볼 수 있어요.'); } catch { return toast('이 화면에서는 방향 센서를 쓸 수 없어요.'); }
  if (S.view!=='tonight') return; Object.assign(Tilt, { on:true, base:null, got:0, abs:false }); addEventListener('deviceorientationabsolute', tiltRead); addEventListener('deviceorientation', tiltRead);
  setTimeout(() => { if (Tilt.on && !Tilt.got) { tiltOff(); toast('방향 센서를 읽지 못했어요. 휴대폰 브라우저에서 앱 주소를 직접 열어주세요.'); } }, 1800);
  S.live = true; S.hour = nowHour(); $('#hr').value = S.hour; S.sky.set(S.hour); skyInfo(); $('#app').classList.add('skyfull'); if (!S.tiltTip) { S.tiltTip = true; setTimeout(() => Tilt.on && skySay('휴대폰을 하늘로 들어봐!'), 500); }
}
function tiltOff() { if (!Tilt.on) return; Tilt.on = false; removeEventListener('deviceorientationabsolute', tiltRead); removeEventListener('deviceorientation', tiltRead); $('#app').classList.remove('skyfull'); S.sky?.aim(null); }
const Air = { city:'', d:null }; // 고른 도시의 시간별 날씨. 서버가 있을 때만
async function airOf(city) { if (self.claude) return null; if (Air.city===city && Air.d && Date.now()-Air.t<18e5) return Air.d; try { const x = await fetch('/api/weather?city='+encodeURIComponent(city), { signal:AbortSignal.timeout(9000) }), o = x.ok && await x.json(); if (!Array.isArray(o?.hours)) return null; Object.assign(Air, { city, d:o.hours, t:Date.now() }); return o.hours; } catch { return null; } }
const airAt = h => { const d = day(nightDay()); d.setHours(Math.floor(h)); const k = ymd(d), H = d.getHours(); return Air.d?.find(x => x.date===k && x.hour===H) || null; };
function skyInfo() { // 시각과 날씨 줄, 아래 달과 행성 칸
  const n = S.sky, h = S.hour; if (!n || !$('#ho')) return; const m = Math.floor(h%1*60+.01); $('#ho').textContent = (S.live ? '지금, ' : '') + when(Math.floor(h)%24) + (m ? ` ${m}분` : ''); $('#live').hidden = !!S.live; const a = S.air && airAt(h);
  $('#wx').innerHTML = a ? `${esc(S.profile.city||'서울')} ${a.sky}, ${a.temp}도${n.sun.alt<-8 ? ` <b>${a.mm>=.1 ? '창가에서 만나요' : a.cloud<30 ? '별 보기 좋아요' : a.cloud<70 ? '구름 사이로 보여요' : '구름이 많은 밤이에요'}</b>` : ''}` : '';
  n.planets.forEach(x => { const o = document.querySelector(`[data-o="${x.k}"]`), up = x.alt>1; if (o) { o.textContent = up ? `${x.dir}쪽 ${highOf(x.alt)}` : '지평선 아래'; o.parentNode.classList.toggle('no', !up); } });
}
function openSky() { // 처음에는 지금 이 순간의 하늘을 보여 주고 시간이 흐르는 대로 따라간다. 막대를 밀면 멈추고, '지금으로'를 누르면 돌아온다
  const c = S.profile.city || '서울', d = nightDay(), [set,rise] = Sky.span(d,c), hr = $('#hr'), at = h => ((h-6)/24*100).toFixed(1)+'%';
  if (S.live===undefined || S.skyDay!==d) S.live = true; S.skyDay = d; if (S.live) S.hour = nowHour(); hr.value = S.hour;
  const r0 = rise-24; hr.style.setProperty('--day', `linear-gradient(90deg,${r0>6.3 ? `#5a4684 0,#f3b48f ${at(r0)},` : ''}#8fc3ee ${at(Math.max(r0,6)+1.3)},#6aa6e2 ${at(12.5)},#8fc3ee ${at(set-1.4)},#f0a07c ${at(set)},#5a4684 ${at(set+.7)},#14122e ${at(set+1.8)},#14122e ${at(Math.min(29.9,rise-1.8))},#5a4684 ${at(Math.min(30,rise-.6))}${rise<30 ? `,#f3b48f ${at(rise)}` : ''})`);
  const w = Sky.shower(d), mine = Object.values(S.entries).filter(e => e.date.startsWith(today().slice(0,7))).sort((a,b) => a.date<b.date?-1:1);
  const n = S.sky = Night.open($('#skc'), { date:d, city:c, hour:S.hour, az:S.az, me:S.profile.sign, theme:(t => ({ pt:t.c[0], mn:t.c[1], bg:SKY[t.id]?.bg || t.c[1] }))(themeSign()), still:still(), shower:w.days<=1, diary:mine.map(e => ({ d:+e.date.slice(8), c:e.emos[0]==='fear' ? '#a58cf0' : EM(e.emos[0]).c })),
    onTurn: a => { S.az = a; const i = Math.round(a/90)%4; document.querySelectorAll('.compass button').forEach((b,k) => k===i ? b.setAttribute('aria-current','true') : b.removeAttribute('aria-current')); }, onDiary: () => { $('#sp').innerHTML = ''; skySay('이건 진짜 별이 아니라, 이번 달 네 일기가 만든 별이야!'); }, onMeteor: () => {}, full:() => Tilt.on, onNudge: v => { Tilt.fix += v; }, onAim: (a,l) => { const t = $('#aimt'); if (t) t.textContent = l<-4 ? '조금 더 위로 들어봐요' : l>68 ? '머리 위' : `${eastOf(a)}쪽 ${l>30 ? '중간 높이' : '낮은 하늘'}`; },
    onPick: x => { const up = x.alt>0; $('#sp').innerHTML = `<b>${esc(x.n)}</b> ${up ? `${eastOf(x.az)}쪽 ${highOf(x.alt)}` : '지금은 지평선 아래에 있어요'}${x.k==='moon' ? `, ${Sky.sky(d).moon}` : x.k==='UMa' ? ', 큰곰자리의 꼬리예요' : x.k==='북극성' ? ', 늘 북쪽을 알려줘요' : x.k===S.profile.sign ? ', 내 별자리예요' : ''}`; skySay(skyWord(x, up)); },
  });
  const m = n.planets.find(x => x.k==='moon'); if (S.az===undefined) n.turn(m.alt>4 ? m.az : n.sun.alt>0 ? n.sun.az : 180); else n.turn(S.az); skyInfo();
  // 이번 달 일기의 별은 이름 없이 하늘 한쪽에 꾸밈으로만 뜨고, 달이 바뀌면 사라진다
  if (S.profile.star1) { const born = mine.findIndex(e => e.date===S.profile.star1), { star1, ...p } = S.profile; S.profile = p; Store.profile(p); if (born>=0) setTimeout(() => S.sky===n && !Tilt.on && n.birth(born), 900); }
  hr.oninput = () => { S.live = false; S.hour = +hr.value; n.set(S.hour); skyInfo(); };
  const tick = setInterval(() => { if (S.sky!==n || !hr.isConnected) return clearInterval(tick); if (nightDay()!==d && !Tilt.on) return keepScroll(); if (S.live) { S.hour = nowHour(); hr.value = S.hour; n.set(S.hour); skyInfo(); } }, 10000);
  airOf(c).then(a => { if (!hr.isConnected || S.sky!==n) return; S.air = !!a; if (a) n.weather(airAt); skyInfo(); });
  if (!self.claude) newsOf().then(l => { const b = $('#news'); if (b && l.length) { b.hidden = false; b.querySelector('ul').innerHTML = l.map(e => `<li><time>${+e.date.slice(5,7)}월 ${+e.date.slice(8)}일</time><div><b>${esc(e.title)}</b>${e.text ? `<span>${esc(e.text)}</span>` : ''}</div></li>`).join(''); } });
}
let newsP; const newsOf = () => newsP ||= fetch('/api/events').then(x => x.ok ? x.json() : null).then(o => (Array.isArray(o?.events) ? o.events : []).filter(e => e.date>=today()).slice(0,5)).catch(() => { newsP = null; return []; });
const MORE_VIEWS = {
  info: () => `${top3('안내','info-back')}<div class="infos">${INFO().map(([h,...p]) => `<section class="card lore"><h2>${h}</h2>${p.join('\n\n').split('\n\n').map(t => `<p>${esc(t).replace(/\n/g,'<br>')}</p>`).join('')}</section>`).join('')}</div>`,

  tonight() {
    const c = S.profile.city || '서울', d = nightDay(), sk = Sky.sky(d), n = Sky.night(d,c), w = Sky.shower(d), sd = day(w.date), wp = Sky.sky(w.date), my = signOf(S.profile.sign), r = rng('nightsky'), phase = (sk.at.moon-sk.at.sun+360)%360;
    return `${top3('오늘의 운세', S.nightFrom && 'night-back')}${seg('tonight')}
    <section class="skyv"><canvas id="skc" tabindex="0" role="img" aria-label="${n.list.map(x => `${x.dir}쪽 ${x.n}`).join(', ')}"></canvas>
      <div class="gaze"><div class="rig wv" role="img" aria-label="하늘을 가리키는 두란이">${part('w-tail','tail')}${part('w-arm','arm')}<div class="bd">${part('w-body')}${part('w-blink','blink')}</div></div></div><p class="bubble say1" id="say" hidden></p>
      <div class="compass" role="group" aria-label="바라보는 쪽">${GAZE.map(([t,a]) => `<button data-a="gaze" data-v="${a}">${t}</button>`).join('')}</div>
      ${canTilt() ? `<button class="tilt" data-a="tilt">${ic('M8 2.500h8a1.500 1.500 0 0 1 1.500 1.500v16a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 20V4A1.500 1.500 0 0 1 8 2.500zM12 7l1.200 3.300 3 1.200-3 1.200L12 16l-1.200-3.300-3-1.200 3-1.200z')}하늘로 들기</button>` : ''}<p class="aimt" id="aimt"></p><button class="ib tiltx" data-a="tilt-off" aria-label="닫기">${ic(I.x)}</button>
      <div class="citybar"><label for="ct" class="sr">어디에서 볼까요?</label><select class="fld" id="ct">${Object.keys(Sky.CITY).map(k => `<option ${k===c?'selected':''}>${k}</option>`).join('')}</select></div></section>
    <div class="hours"><div class="ho1"><output id="ho" for="hr"></output><button class="live" id="live" data-a="sky-now" hidden>지금으로</button></div><input type="range" id="hr" min="6" max="30" step="any" aria-label="시각"><p id="wx"></p><p id="sp" aria-live="polite"></p></div>
    <section class="card lore see3"><h2>달과 행성</h2><div class="orbs">${Object.keys(PLC).map(k => `<button data-a="sky-pick" data-v="${k}"><svg viewBox="-20 -20 40 40" aria-hidden="true">${k==='moon' ? moonOf(phase,15) : `<circle r="15" fill="${PLC[k]}" opacity=".18"/><circle r="9" fill="${PLC[k]}"/>${k==='saturn' ? `<ellipse rx="17" ry="5" fill="none" stroke="${PLC[k]}" stroke-width="2" transform="rotate(-18)"/>` : ''}`}</svg><b>${PLN[k]}</b><span data-o="${k}"></span></button>`).join('')}</div><dl><div><dt>해 지는 때</dt><dd>${n.sunset}</dd></div>${n.moonrise ? `<div><dt>달 뜨는 때</dt><dd>${n.moonrise}</dd></div>` : ''}</dl></section>
    ${opened() ? `<section class="card lore"><h2>이 하늘이 정한 오늘의 순위</h2>${wheel(sk,my)}<p>별점에서는 하늘을 열두 칸으로 나눠요. 달과 행성이 어느 칸에 있는지로 순위를 매겨서, 오늘 ${my.n}는 ${sk.rank.indexOf(my.id)+1}위예요.</p><button class="btn w dark" data-a="to-rank">전체 순위 보기</button></section>` : ''}
    <section class="card lore news" id="news" hidden><h2>다가오는 하늘 소식</h2><ul></ul></section>
    <section class="card pearl lore showr"><svg class="rain" viewBox="0 0 320 120" aria-hidden="true"><g>${Array.from({length:11}, (_,i) => { const a = 20+i*14+r()*8, q = 26+r()*26, l = 26+r()*44, x = Math.cos(a*Math.PI/180), y = Math.sin(a*Math.PI/180); return `<line style="--d:${(i*.37%2.6).toFixed(2)}s" x1="${(160+x*q).toFixed(0)}" y1="${(6+y*q*.8).toFixed(0)}" x2="${(160+x*(q+l)).toFixed(0)}" y2="${(6+y*(q+l)*.8).toFixed(0)}"/>`; }).join('')}</g><g transform="translate(284 30)">${moonOf((wp.at.moon-wp.at.sun+360)%360,13)}</g></svg><h2>${w.days ? `${w.name}까지 ${w.days}일` : `오늘 밤은 ${w.name}`}</h2><p>${sd.getMonth()+1}월 ${sd.getDate()}일 밤부터 다음 날 새벽 사이에 가장 많이 떨어져요. 아주 어둡고 맑은 곳에서는 한 시간에 ${w.count}개까지 보이기도 해요.${/사분의/.test(w.name) ? ' 사분의자리는 지금은 쓰지 않는 옛 별자리 이름이에요.' : ''}</p><p>${w.lit<30 ? '달빛이 약해서 보기 좋은 해예요.' : w.lit<65 ? '달이 떠 있으면 달을 등지고 보세요.' : '달이 밝아서 큰 별똥별 위주로 보일 거예요.'}</p>${canSave ? '<button class="btn ink w" style="margin-top:16px" data-a="ics">달력에 알림 넣기</button>' : ''}</section>`;
  },

  tlog() {
    const l = [...(S.profile.tlog||[])].reverse(), k = f => l.filter(f).length, kept = l.filter(x => typeof x.c==='number'), avg = (a,f) => a.length ? Math.round(a.reduce((s,x) => s+f(x),0)/a.length*10)/10 : 0, END = { talk:'이야기만 했어요', draft:'초안까지 봤어요', same:'그대로 썼어요', fix:'고쳐 썼어요', own:'직접 썼어요' };
    return `${top3('이야기한 기록','my')}${l.length ? `<section class="card"><div class="stat" style="margin-top:0;padding-top:0;border-top:0"><div><b>${l.length}번</b>나눈 이야기</div><div><b>${avg(l,x => x.q)}번</b>평균 되물음</div><div><b>${kept.length ? avg(kept,x => x.c)+'%' : '아직'}</b>평균 고친 비율</div></div></section>
    <div class="tl">${l.map(x => `<section class="card"><b>${nice(x.d)}</b><em>${END[x.o]||''}${x.o==='fix' ? ` (${x.c}%)` : ''}</em><p>되물음 ${x.q}번 · 찾아보기 ${x.t}번 · 다시 쓰기 ${x.r}번${x.f ? ` · 끊김 ${x.f}번` : ''}${x.h ? ' · AI 없이' : ''}</p></section>`).join('')}</div><button class="btn w dark" style="margin-top:12px;flex:none" data-a="tlog-copy">표로 복사하기</button>` : '<p class="note" style="margin-top:30px">두란이와 이야기하며 일기를 쓰면 여기에 기록이 생겨요.</p>'}`;
  },

  talk() {
    const t = S.talk, n = talkMine(t).length, last = t.log.at(-1), end = last.draft || last.care, tips = ['별일 없었어','좋은 일 있었어','좀 힘들었어','너무 피곤해'];
    return `${top3('두란이와 이야기하기','talk-back')}<div class="talk" aria-live="polite">${n ? '' : `<div class="hello">${otter('-smile')}<div class="bubble up">${t.log[0].text}</div></div>`}
    ${n ? t.log.map((m,i) => m.care ? CARE : m.me ? `<p class="mine">${esc(m.text)}</p>` : `<div class="yours"><div class="bubble">${esc(m.text)}</div>${m.draft ? draftCard(m,i,t) : m.fail ? '<button class="lnk" data-a="talk-again">다시 보내기</button>' : ''}</div>`).join('') : ''}
    ${t.busy ? '<div class="yours"><div class="bubble wait">듣고 있어<i></i><i></i><i></i></div></div>' : ''}</div>
    <div class="askbox">${n ? !end && !t.busy ? '<button class="lnk fin" data-a="talk-end">이제 일기로 정리해줘</button>' : '' : `<div class="chips" aria-label="첫마디">${tips.map(x => `<button data-a="talk-tip" data-v="${x}">${x}</button>`).join('')}</div>`}<form id="tkf"><input class="fld" id="tk" maxlength="500" autocomplete="off" placeholder="${last.draft ? '더 말하거나 고칠 점을 알려줘' : '편하게 말해줘'}" aria-label="두란이에게 할 말"><button class="btn" ${t.busy?'disabled':''}>보내기</button></form></div>`;
  },

  friends() {
    const p = S.profile, l = p.friends || [], mine = readCode(myCode());
    return `${top3('나의 한달 은하')}${seg('friends')}${web({ name:p.name, e:mine.e, c:mine.c }, l)}<p class="say" style="font-size:17px">${l.length ? `별 ${l.length+1}개가 이어졌어요` : '친구의 별을 이어 우리만의 별자리를 만들어요'}</p><p class="note">${l.length ? '이번 달에 많이 느낀 감정의 색으로 빛나요. 이름을 누르면 둘의 이야기가 보여요.' : '내 별을 보내고, 친구의 별을 받아 붙여넣어 주세요.'}</p>
    <button class="btn w" style="margin-top:16px;flex:none" data-a="f-send">내 별 보내기</button><form id="ff"><input class="fld" id="fc" maxlength="600" autocomplete="off" aria-label="친구 별 코드" placeholder="받은 별 붙여넣기"><button class="btn dark">잇기</button></form>`;
  },

  print() {
    const k = S.print ||= 'poster';
    return `${top3('간직하기','month')}<div class="kinds" role="group" aria-label="모양">${[['poster','포스터'],['postcard','엽서'],['wall','배경화면']].map(([i,t]) => `<button data-a="kind" data-v="${i}" aria-pressed="${i===k}">${t}</button>`).join('')}</div><div class="proof ${k}" id="pf"><div class="spin"></div></div>${canSave ? `<button class="btn w" style="margin-top:14px;flex:none" data-a="print-save" id="ps" disabled>${ic(I.save)}이미지 저장</button>` : ''}`;
  },
};

// 엽서와 포스터: 은하를 두 배 크기로 다시 그려 글씨와 함께 담는다
async function makePrint(k) {
  const l = monthList(), [y,m] = S.ym.split('-').map(Number), art = document.createElement('canvas'), out = document.createElement('canvas'), x = out.getContext('2d'), m1 = Memory.month(l, skipSad), s = themeSign(), who = S.demo ? '두란두란' : S.profile.name;
  await Promise.all(['800 60px Hahmlet','500 30px "IBM Plex Sans KR"','700 30px "IBM Plex Sans KR"'].map(f => document.fonts.load(f, '나의 우주'+who+'0123년월'))).catch(() => {});
  paintMonth(art, l, true, null, 2); const A = art.width/art.height, H = z => `800 ${z}px Hahmlet, serif`, B = (z,w=500) => `${w} ${z}px "IBM Plex Sans KR", sans-serif`;
  const star = (cx,cy,r,c) => { x.save(); x.translate(cx,cy); x.scale(r/10,r/10); x.fillStyle = c; const p = new Path2D(S4); x.fill(p); if (c==='#4A3A7C') { x.strokeStyle = '#a58cf0'; x.lineWidth = .8; x.stroke(p); } x.restore(); }, text = (t,X,Y,f,c,a='left') => { x.font = f; x.fillStyle = c; x.textAlign = a; x.fillText(t,X,Y); };
  const cover = (X,Y,w,h) => { const r = w/h, sw = r>A ? art.width : art.height*r, sh = r>A ? art.width/r : art.height; x.drawImage(art,(art.width-sw)/2,(art.height-sh)/2,sw,sh,X,Y,w,h); };
  const top = m1.emos.slice(0,5), title = `${m}월의 우주`, sub = `${y}년, ${l.length}개의 하루`;
  if (k==='wall') { out.width = 1440; out.height = 2560; cover(0,0,1440,2560); const g = x.createLinearGradient(0,1900,0,2560); g.addColorStop(0,'#05050c00'); g.addColorStop(1,'#05050ce6'); x.fillStyle = g; x.fillRect(0,1900,1440,660); text(title,720,2330,H(84),'#fff','center'); text(sub,720,2410,B(38),'#ffffffd0','center'); }
  else if (k==='postcard') { out.width = 1800; out.height = 1200; x.fillStyle = s?.c[3] || '#f4f2ff'; x.fillRect(0,0,1800,1200); cover(60,60,960,1080); x.textBaseline = 'alphabetic';
    text(title,1090,190,H(76),'#241e36'); text(sub,1092,250,B(32),'#4d4662'); top.slice(0,4).forEach(([i,n],q) => { const Y = 350+q*66; star(1112,Y,24,EM(i).c); text(EM(i).n,1156,Y+12,B(32,700),'#241e36'); text(n+'번',1700,Y+12,B(30),'#4d4662','right'); });
    x.strokeStyle = '#241e3640'; x.lineWidth = 2; for (let q=0;q<4;q++) { x.beginPath(); x.moveTo(1092,740+q*92); x.lineTo(1700,740+q*92); x.stroke(); } text('두란두란',1700,1130,H(34),'#4d4662','right'); }
  else { out.width = 1500; out.height = 2122; const g = x.createLinearGradient(0,0,0,2122); g.addColorStop(0,'#07060f'); g.addColorStop(1,s ? css(mix(rgb(s.c[1]),[14,11,28],.62)) : '#2b2546'); x.fillStyle = g; x.fillRect(0,0,1500,2122); cover(90,90,1320,1480); x.strokeStyle = '#ffffff55'; x.lineWidth = 2; x.strokeRect(90,90,1320,1480);
    text(title,90,1722,H(120),'#fff'); text(`${who==='두란두란' ? '' : who+'의 하늘, '}${sub}`,94,1794,B(36),'#ffffffd8'); const w = 1320/Math.max(top.length,1); top.forEach(([i,n],q) => { const X = 90+w*q; star(X+24,1902,26,EM(i).c); text(EM(i).n,X+64,1896,B(32,700),'#fff'); text(n+'번',X+64,1938,B(28),'#ffffffc8'); }); text('두란두란',1410,2046,H(38),'#ffffffc8','right'); }
  return out;
}
const pickCity = () => { const c = $('#ct'); if (c) c.onchange = async e => { S.profile = { ...S.profile, city:e.target.value }; if (S.view==='tonight') keepScroll(); told(await Store.profile(S.profile)); }; };
// 새로 쓴 일기의 별이 달력의 제자리로 날아가 앉는다
function flyStar() {
  const d = S.fly; if (!d || S.demo) return; S.fly = null; const c = V.querySelector(`.grid [data-v="${d}"] svg`); if (!c || still()) return;
  const app = $('#app'), A = app.getBoundingClientRect(), f = document.createElement('div'); f.className = 'flyst'; f.innerHTML = star(S.entries[d].emos); c.style.visibility = 'hidden'; c.style.animation = 'none'; app.append(f);
  setTimeout(() => { const b = c.parentNode.getBoundingClientRect(), k = A.width/app.offsetWidth || 1, x1 = (b.left-A.left+b.width/2)/k, y1 = (b.top-A.top+b.height/2)/k, hs = V.querySelector('.hold .hs')?.getBoundingClientRect(), x0 = hs?.width ? (hs.left-A.left+hs.width/2)/k : app.offsetWidth/2, y0 = hs?.width ? (hs.top-A.top+hs.height/2)/k : app.offsetHeight*.62, z1 = 32/28, mx = (x0+x1)/2+(x1<x0 ? 90 : -90), at = q => [(1-q)**2*x0+2*q*(1-q)*mx+q*q*x1, (1-q)**2*y0+2*q*(1-q)*(Math.min(y0,y1)-90)+q*q*y1];
    const F = Array.from({length:21}, (_,i) => { const q = i/20, [x,y] = at(q); return { transform:`translate(${x}px,${y}px) scale(${2.1-(2.1-z1)*q}) rotate(${q*180}deg)`, opacity:1 }; }); F.unshift({ transform:`translate(${x0}px,${y0}px) scale(1.4)`, opacity:0, offset:0 }); F.slice(1).forEach((q,i) => q.offset = .22+i/20*.78);
    const a = f.animate(F, { duration:1500, easing:'ease-in-out', fill:'both' }), end = () => { f.remove(); c.style.visibility = ''; if (c.isConnected) { const n = c.getBoundingClientRect(); Space.burst(n.left+n.width/2, n.top+n.height/2, 14, S.entries[d] && S.entries[d].emos.map(i => EM(i).c)); c.animate([{ scale:1.7 },{ scale:1 }], { duration:380, easing:'ease-out' }); } }; a.onfinish = end; a.oncancel = end; }, 900);
}
const MORE_AFTER = {
  diary: flyStar,
  write() { V.classList.toggle('blank', !S.w.text.trim()); },
  talk() { V.querySelectorAll('.yours details').forEach(d => d.ontoggle = () => { if (d.open) V.scrollTo({ top:V.scrollTop + Math.max(0, d.getBoundingClientRect().bottom - $('.askbox').getBoundingClientRect().top + 12), behavior:still()?'instant':'smooth' }); }); },
  tonight() { pickCity(); openSky(); $('#skc').onkeydown = e => { const q = { ArrowRight:20, ArrowLeft:-20 }[e.key]; if (q) { e.preventDefault(); S.sky.turn((S.sky.az+q+360)%360); } }; },
  print() { const k = S.print, job = S.pjob = {}; setTimeout(async () => { try { const c = await makePrint(k); if (S.pjob!==job || S.view!=='print') return; job.c = c; c.setAttribute('role','img'); c.setAttribute('aria-label','저장할 그림 미리보기'); $('#pf').replaceChildren(c); if ($('#ps')) $('#ps').disabled = false; } catch (e) { console.warn(e); if (S.pjob===job && S.view==='print') $('#pf').innerHTML = '<p class="note">그림을 만들지 못했어요. 다른 모양을 눌러 다시 해주세요.</p>'; } }, 80); },
};
const MORE_ACT = {
  'act-ask': () => { const a = actToday(); if (!a) return draw('card'); modal(`<h1>${esc(a.t)}</h1><p>${a.done ? '오늘 해냈어요!' : '오늘의 행운의 행동이에요. 해봤나요?'}</p>${a.done ? '' : '<button class="btn ink" data-a="act-did">해봤어요</button>'}<button class="btn ${a.done ? 'ink' : ''}" data-a="shut">${a.done ? '닫기' : '아직이요'}</button>`); },
  'act-did': async () => { shut(); const t = today(), e = S.entries[t]; S.profile = { ...S.profile, act:{ ...S.profile.act, done:true } }; if (e) { e.did = S.profile.act.t; Store.entry(e); } keepScroll(); told(await Store.profile(S.profile)); },
tilt: () => tiltOn(), 'tilt-off': () => tiltOff(), 'sky-now': () => { S.live = true; S.hour = nowHour(); $('#hr').value = S.hour; S.sky.set(S.hour); skyInfo(); }, gaze: (b,v) => S.sky?.turn(+v), 'sky-pick': (b,v) => { V.scrollTo({ top:0, behavior:still()?'instant':'smooth' }); S.sky?.pick(v); },
  tlog: () => draw('tlog'), 'tlog-copy': async () => { const O = { talk:'이야기만', draft:'초안까지', same:'그대로 씀', fix:'고쳐 씀', own:'직접 씀' }, t = [['날짜','되물음','찾아보기','다시 쓰기','끊김','방식','결과','고친 비율(%)'], ...S.profile.tlog.map(x => [x.d,x.q,x.t,x.r,x.f,x.h?'AI 없이':'에이전트',O[x.o],x.c??''])].map(r => r.join('\t')).join('\n'); try { await navigator.clipboard.writeText(t); toast('표를 복사했어요. 시트에 붙여넣을 수 있어요.'); } catch { toast('지금은 복사할 수 없어요.'); } },
  talk: () => { if (talks() && !S.profile.talkok) return modal(`<h1>두란이와 이야기하기</h1><p>여기서 나눈 이야기는 두란이가 되묻고 일기로 정리할 수 있게 구글 제미나이로 보내요. 구글이 서비스를 개선하는 데 쓰거나 사람이 읽을 수 있으니, 이름이나 비밀은 적지 마세요.</p><p>직접 쓴 일기와 지난 일기는 보내지 않아요.</p><button class="btn ink" data-a="talk-yes">이야기할래요</button><button class="btn" data-a="shut">직접 쓸래요</button>`); talkOpen(); },
  'talk-yes': async () => { shut(); S.profile = { ...S.profile, talkok:true }; talkOpen(); told(await Store.profile(S.profile)); },
  'talk-back': () => draw('write'), 'talk-tip': (b,v) => talkSay(v), 'talk-end': () => talkSay('', true), 'talk-again': () => { const m = talkMine(S.talk).at(-1); S.talk.log.splice(S.talk.log.indexOf(m)); talkSay(m.text); },
  'talk-ok': (b,v) => { const d = S.talk?.log[+v]?.draft; if (!d) return; S.talk.used = d; Object.assign(S.w, { text:d.text, emos:[...d.emos], self:false, care:false, tone:'', galaxy:'', names:[], say:FACE[d.emos[0]] }); draw('pick'); },
  'talk-fix': (b,v) => { const d = S.talk?.log[+v]?.draft; if (!d) return; S.talk.used = d; S.w.text = d.text; draw('write'); $('#tx').focus(); },
  info: () => { S.infoFrom = S.view; draw('info'); }, 'info-back': () => draw(S.infoFrom || 'my'),
  tonight: () => { if (S.view!=='tonight') S.nightFrom = ['home','card','star'].includes(S.view) ? S.view : ''; draw('tonight'); }, 'night-back': () => draw(S.nightFrom || 'home'),
  friends: () => { stash(); S.w = null; draw('friends'); }, print: () => draw('print'), kind: (b,v) => { S.print = v; draw('print'); },
  'print-save': async () => { const c = S.pjob?.c; if (!c) return; c.toBlob(async b => { try { await canSave.save({ filename:`duranduran-${S.ym}-${S.print}.png`, data:b }); } catch { toast('저장하지 않았어요. 필요하면 다시 눌러주세요.'); } }, 'image/png'); },
  ics: async () => { const w = Sky.shower(today()); await saveIcs('duranduran-meteor.ics', w.date, `${w.name} 보는 밤`, '어두운 곳에서 하늘을 넓게 바라보세요.', new Date(w.date+'T22:00:00+09:00'), 120, '-PT3H'); },
  'f-send': async () => { const c = myCode(), out = !self.claude, t = out ? `${location.origin}${location.pathname}#${c}` : c; if (out && navigator.share && matchMedia('(pointer:coarse)').matches) try { return await navigator.share({ title:'두란두란', text:`${S.profile.name}의 별이 도착했어요`, url:t }); } catch (e) { if (e.name==='AbortError') return; }
    try { await navigator.clipboard.writeText(t); toast(out ? '내 별 링크를 복사했어요. 친구에게 보내주세요.' : '내 별 코드를 복사했어요. 친구에게 보내주세요.'); } catch { modal(`<h1>내 별 코드</h1><p>아래를 길게 눌러 복사해 주세요.</p><p class="code">${esc(t)}</p><button class="btn ink" data-a="shut">닫기</button>`); } },
  'f-yes': () => { const f = S.invite; S.invite = null; shut(); f && addFriend(f); },
  friend: (b,v) => { const f = (S.profile.friends||[]).find(x => x.id===v); if (f) modal(`<h1>${esc(f.n)}</h1><p>${signOf(f.s).n}${f.e ? ` · ${+f.y.slice(5)}월에는 '${EM(f.e).n}' 별이 많았고, 별을 ${f.c}개 채웠어요.` : ''}</p><p>${pair(S.profile.sign,f.s)}</p><button class="btn ink" data-a="shut">닫기</button><button class="btn" data-a="f-del" data-v="${f.id}">별 지우기</button>`); },
  'f-del': async (b,v) => { shut(); S.profile = { ...S.profile, friends:S.profile.friends.filter(x => x.id!==v) }; draw('friends'); told(await Store.profile(S.profile)); },
  'to-rank': () => { S.rank = true; draw('fortune'); },
  did: async (b,v) => { S.profile = { ...S.profile, act:{ ...S.profile.act, done:v==='1' } }; if (v==='1' && !S.w.text.trim()) S.w.text = `오늘은 '${S.profile.act.t}'를 해봤다. `; keepScroll(); const t = $('#tx'); if (v==='1') { t.focus(); t.setSelectionRange(t.value.length,t.value.length); } told(await Store.profile(S.profile)); },
  how: () => { const a = actToday(); modal(`<h1>두란이가 고른 과정</h1><ol class="how">${a.steps.map(t => `<li><b>${esc(str(t.tool,40))}</b>${t.input ? `<span>"${esc(str(t.input,80))}"</span>` : ''}<span>${esc(str(t.result,160))}</span></li>`).join('')}<li><b>내 기분에 맞추기</b><span>휴대폰 안에서 요즘 일기의 감정을 보고 하나를 골랐어요.</span></li></ol><button class="btn ink" data-a="shut">닫기</button>`); },
};
const MORE_TAB = { tlog:3, talk:2, info:3, tonight:1, friends:2, print:2 };
