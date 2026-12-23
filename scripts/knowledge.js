// public/data.js의 별자리 이야기를 벡터DB에 넣을 조각으로 나눠 data/knowledge.json을 만든다: node scripts/knowledge.js
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const { SIGNS, LORE, EMOS } = vm.runInNewContext(fs.readFileSync(path.join(root, 'public/data.js'), 'utf8') + ';({SIGNS,LORE,EMOS})');
const docs = [], add = (id, title, text) => docs.push({ id, title, text:text.replace(/\s+/g, ' ').trim() });
SIGNS.forEach((s, i) => {
  const l = LORE[s.id], to = SIGNS[(i + 1) % 12].from, end = new Date(Date.UTC(2025, to[0] - 1, to[1] - 1));
  add(s.id + '-meaning', `${s.n}의 의미`, `${s.n}는 ${s.from[0]}월 ${s.from[1]}일부터 ${end.getUTCMonth() + 1}월 ${end.getUTCDate()}일까지 태어난 사람의 별자리예요. 성격을 나타내는 말은 ${s.k}이에요. ${l.m}`);
  l.s.split('\n\n').forEach((p, k) => add(`${s.id}-myth-${k + 1}`, `${s.n} 설화: ${l.h}`, p));
  add(s.id + '-sky', `${s.n} 보는 때와 밝은 별`, `${s.n}는 ${l.see}월 저녁 9시쯤 남쪽 하늘에서 보기 좋아요. 가장 밝은 별은 ${l.b[0]}이고 ${l.b[1]}이에요. 크기는 별자리 88개 중 ${l.r}번째예요. 태양은 ${l.sun}에 이 별자리를 지나요.`);
  add(s.id + '-astronomy', `${s.n}의 천문 이야기`, l.a);
});
add('zodiac-dates', '생일 별자리와 실제 하늘이 다른 까닭', '생일로 정하는 별자리의 날짜는 약 2천 년 전 하늘을 기준으로 해요. 지구의 자전축이 천천히 흔들리는 세차운동 때문에 지금 태양이 실제로 지나는 별자리와는 한 달쯤 어긋나요.');
add('zodiac-ophiuchus', '열세 번째 별자리 뱀주인자리', '태양은 11월 30일쯤부터 12월 17일쯤까지 뱀주인자리를 지나요. 하지만 별점의 황도 12궁은 하늘을 열두 칸으로 똑같이 나눈 것이라 뱀주인자리는 들어가지 않아요.');
add('app-ranking', '두란두란의 운세 순위를 정하는 방법', '두란두란은 그날 정오의 해, 달, 행성의 실제 위치를 계산하고 각 별자리와 이루는 각도에 점수를 매겨 순위를 정해요. 점수 규칙은 앱이 정한 것이고, 운세가 맞는다는 과학적 근거는 없어서 재미로 봐야 해요.');
add('app-galaxy', '일기가 은하가 되는 방법', '일기를 쓰면 감정을 네 가지까지 고를 수 있고, 첫 번째 감정의 색으로 그날의 은하가 그려져요. 한 달 동안 모은 은하는 나의 우주로 볼 수 있어요.');
EMOS.forEach(e => add('emotion-' + e.id, `감정 ${e.n}`, `${e.n}는 두란두란의 감정 가운데 하나예요. ${e.tag} 같은 느낌이고 색은 ${e.c}예요.`));
fs.writeFileSync(path.join(root, 'data/knowledge.json'), JSON.stringify(docs, null, 1) + '\n');
console.log(docs.length + '개 조각을 만들었어요');
