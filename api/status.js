// 화면이 켜질 때 제미나이가 연결됐는지 알려 준다. 키 자체는 보내지 않는다.
const { diaryOn } = require('../lib/gemini.js'), { vectorOn } = require('../lib/vector.js');
module.exports = (req, res) => { res.setHeader('cache-control', 'no-store'); res.status(200).json({ gemini:!!process.env.GEMINI_API_KEY, diary:diaryOn(), ask:vectorOn() }); };
