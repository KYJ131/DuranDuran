// 화면이 켜질 때 제미나이, 벡터DB, 그림 AI가 연결됐는지 알려 준다. 키 자체는 보내지 않는다.
const { vectorOn } = require('../lib/vector.js'), { paintOn } = require('../lib/paint.js');
module.exports = (req, res) => { res.setHeader('cache-control', 'no-store'); res.status(200).json({ gemini:!!process.env.GEMINI_API_KEY, ask:vectorOn(), paint:paintOn() }); };
