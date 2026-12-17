'use strict';
/* ==========================================================================
   선교팀 앱 메이커 (Mission App Maker)
   - 빌더 모드: 팀 정보 입력 → 압축 링크 생성 / 단독 HTML 저장
   - 뷰어 모드: #team=... 링크로 접속하면 팀 앱 화면
   - 외부 CDN·서버 없음. 데이터는 링크 안에만 담깁니다.
   ========================================================================== */

const PUBLIC_BASE = 'https://sysoppark-oss.github.io/mission-app-builder/';
const DRAFT_KEY = 'mam.draft.v1';
const STANDALONE = !!window.__STANDALONE__;

/* ------------------------------------------------------------------ 도우미 */
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

let toastTimer = null;
function toast(msg, ms = 2600) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function askConfirm(text, okText = '확인') {
  return new Promise((resolve) => {
    const m = $('#modal');
    $('#modalTitle').textContent = text;
    $('#modalOk').textContent = okText;
    m.hidden = false;
    const finish = (v) => {
      m.hidden = true;
      $('#modalOk').onclick = null;
      $('#modalCancel').onclick = null;
      m.onclick = null;
      resolve(v);
    };
    $('#modalOk').onclick = () => finish(true);
    $('#modalCancel').onclick = () => finish(false);
    m.onclick = (e) => { if (e.target === m) finish(false); };
  });
}

function today0() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}
function parseISO(s) {
  if (!s) return null;
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3]);
}
function addDays(d, n) { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
function isoOf(d) {
  if (!d) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function sameDay(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
function dateShort(iso) {
  const d = parseISO(iso);
  return d ? `${d.getMonth() + 1}/${d.getDate()}` : '';
}
function dateLong(iso) {
  const d = parseISO(iso);
  return d ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})` : '';
}
function dateDot(iso) {
  const d = parseISO(iso);
  return d ? `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}` : '';
}
function nightsText(start, end) {
  const s = parseISO(start), e = parseISO(end);
  if (!s || !e || e < s) return '';
  const n = Math.round((e - s) / 86400000);
  return `${n}박 ${n + 1}일`;
}
function periodText(start, end) {
  const s = parseISO(start), e = parseISO(end);
  if (!s && !e) return '';
  if (s && e) {
    if (s.getFullYear() === e.getFullYear()) return `${dateDot(start)} ~ ${e.getMonth() + 1}.${e.getDate()}`;
    return `${dateDot(start)} ~ ${dateDot(end)}`;
  }
  return s ? dateDot(start) + '~' : '~' + dateDot(end);
}
function periodPlain(start, end) {
  const s = parseISO(start), e = parseISO(end);
  if (s && e) return `${s.getFullYear()}년 ${s.getMonth() + 1}월 ${s.getDate()}일(${WEEK[s.getDay()]}) ~ ${e.getMonth() + 1}월 ${e.getDate()}일(${WEEK[e.getDay()]})`;
  return dateLong(start);
}

/* ------------------------------------------------------- 나라별 기본 자료 */
const PRESETS = {
  jp: {
    code: 'jp', flag: '🇯🇵', name: '일본', lang: 'ja-JP',
    phrases: [
      { n: 'こんにちは', p: '콘니치와', k: '안녕하세요' },
      { n: 'はじめまして。韓国から来ました。', p: '하지메마시테. 캉코쿠카라 키마시타', k: '처음 뵙겠습니다. 한국에서 왔어요' },
      { n: '私はクリスチャンです。', p: '와타시와 크리스챠앙데스', k: '저는 그리스도인입니다' },
      { n: 'イエス様があなたを愛しています。', p: '이에수사마가 아나타오 아이시테이마스', k: '예수님께서 당신을 사랑하십니다' },
      { n: '一緒にお祈りしてもいいですか。', p: '잇쇼니 오이노리 시테모 이이데스카', k: '함께 기도해도 될까요?' },
      { n: '教会はどこですか。', p: '쿄카이와 도코데스카', k: '교회가 어디예요?' },
      { n: 'ありがとうございます。', p: '아리가토 고자이마스', k: '감사합니다' },
      { n: 'すみません。', p: '스미마셍', k: '실례합니다 · 죄송합니다' },
      { n: 'これはいくらですか。', p: '코레와 이쿠라데스카', k: '이거 얼마예요?' },
      { n: 'お会計をお願いします。', p: '오카이케이오 오네가이시마스', k: '계산해 주세요' },
      { n: '駅はどこですか。', p: '에키와 도코데스카', k: '역이 어디예요?' },
      { n: '神様の祝福がありますように。', p: '카미사마노 슈쿠후쿠가 아리마스 요니', k: '하나님의 축복이 있기를' }
    ],
    emg: [
      { l: '경찰', num: '110' },
      { l: '화재 · 구급', num: '119' },
      { l: '관광 · 통역 상담(일본정부)', num: '050-3816-2787' }
    ],
    prep: [
      '여권 (6개월 이상 유효)',
      '항공권 · e티켓 사본',
      '여행자 보험 증서',
      '엔화 현금 · 해외 결제 카드',
      '유심/eSIM 또는 포켓 와이파이',
      '돼지코 어댑터 (일본 110V · A타입)',
      '상비약 (감기 · 소화 · 밴드 · 지사제)',
      '손소독제 · 마스크',
      '일본어 전도지 · 명함 크기 초대장',
      '팀 명단 · 비상 연락망',
      '접이식 우산 · 편한 신발'
    ],
    guide: [
      '일본은 정시에 출발합니다. 약속 시간 5분 전 도착을 기준으로 움직이세요.',
      '지하철·버스 안에서는 통화를 삼가고 휴대폰은 매너 모드로 두세요.',
      '길거리 쓰레기통이 거의 없습니다. 쓰레기는 봉투에 담아 숙소에서 버리세요.',
      '식당 계산은 보통 입구 계산대에서 합니다. "오카이케이 오네가이시마스"',
      '사람 얼굴이 나오는 사진은 꼭 양해를 구하고, 예배당 안에서는 촬영 전에 허락을 받으세요.',
      '팁 문화가 없습니다. 거스름돈은 그대로 받으시면 됩니다.',
      '온천·목욕탕은 탕에 들어가기 전 몸을 씻고, 수건은 물 밖에 둡니다.'
    ]
  },
  th: {
    code: 'th', flag: '🇹🇭', name: '태국', lang: 'th-TH',
    phrases: [
      { n: 'สวัสดีครับ', p: '싸왓디 캅 (여성은 ค่ะ "카")', k: '안녕하세요' },
      { n: 'ขอบคุณครับ', p: '컵쿤 캅', k: '감사합니다' },
      { n: 'ขอโทษครับ', p: '커톳 캅', k: '죄송합니다 · 실례합니다' },
      { n: 'ผมมาจากประเทศเกาหลีครับ', p: '폼 마 짝 쁘라텟 까오리 캅', k: '저는 한국에서 왔습니다' },
      { n: 'ผมเป็นคริสเตียนครับ', p: '폼 뻰 크릿띠안 캅', k: '저는 그리스도인입니다' },
      { n: 'พระเยซูรักคุณ', p: '프라예수 락 쿤', k: '예수님께서 당신을 사랑하십니다' },
      { n: 'อธิษฐานด้วยกันได้ไหมครับ', p: '아팃탄 두어이 깐 다이 마이 캅', k: '함께 기도해도 될까요?' },
      { n: 'คริสตจักรอยู่ไหนครับ', p: '크릿따짝 유 나이 캅', k: '교회가 어디예요?' },
      { n: 'ราคาเท่าไหร่ครับ', p: '라카 타오라이 캅', k: '얼마예요?' },
      { n: 'ห้องน้ำอยู่ไหนครับ', p: '홍남 유 나이 캅', k: '화장실이 어디예요?' },
      { n: 'ขอบคุณพระเจ้า', p: '컵쿤 프라짜오', k: '하나님 감사합니다' },
      { n: 'ลาก่อนครับ', p: '라껀 캅', k: '안녕히 가세요' }
    ],
    emg: [
      { l: '관광경찰', num: '1155' },
      { l: '경찰', num: '191' },
      { l: '구급 · 응급', num: '1669' }
    ],
    prep: [
      '여권 (6개월 이상 유효)',
      '항공권 · 숙소 예약 확인서 사본',
      '여행자 보험 증서',
      '모기 기피제 · 벌레 물린 데 바르는 약',
      '상비약 (설사약 · 소화제 · 밴드)',
      '멀티탭 (220V · 우리나라 플러그 대부분 사용 가능)',
      '얇고 긴 옷 (사원 방문 예절)',
      '접이식 우산 · 우비',
      '생수 구입비 · 소액 현금(밧)',
      '손소독제 · 물티슈'
    ],
    guide: [
      '사원(왓)에 들어갈 때는 어깨와 무릎을 가리고 신발을 벗습니다.',
      '부처상·승려를 함부로 만지지 말고, 여성은 승려에게 직접 물건을 건네지 않습니다.',
      '왕실을 존중하는 표현을 쓰세요. 왕실을 다루는 농담은 피합니다.',
      '식사는 숟가락으로, 포크는 음식을 밀어 넣는 데 씁니다.',
      '머리를 만지거나 발로 사람을 가리키는 행동을 피하세요.',
      '물은 반드시 생수나 정수된 물을 드세요.',
      '팁은 소액(20~50밧)이 관행입니다.'
    ]
  },
  vn: {
    code: 'vn', flag: '🇻🇳', name: '베트남', lang: 'vi-VN',
    phrases: [
      { n: 'Xin chào', p: '신 짜오', k: '안녕하세요' },
      { n: 'Cảm ơn anh/chị', p: '깜 언 안 / 찌', k: '감사합니다' },
      { n: 'Xin lỗi', p: '신 로이', k: '죄송합니다' },
      { n: 'Tôi đến từ Hàn Quốc', p: '또이 덴 뜨 한 꾸옥', k: '저는 한국에서 왔습니다' },
      { n: 'Tôi là tín đồ Cơ Đốc', p: '또이 라 띤 도 꺼 독', k: '저는 그리스도인입니다' },
      { n: 'Chúa Giê-xu yêu bạn', p: '쭈아 제수 여우 반', k: '예수님께서 당신을 사랑하십니다' },
      { n: 'Chúng ta cùng cầu nguyện nhé', p: '쭝 따 꿍 께우 응우옌 녜', k: '우리 함께 기도해요' },
      { n: 'Nhà thờ ở đâu?', p: '냐 트허 어 더우', k: '교회가 어디예요?' },
      { n: 'Cái này bao nhiêu tiền?', p: '까이 나이 바오 뉴 띠엔', k: '이거 얼마예요?' },
      { n: 'Nhà vệ sinh ở đâu?', p: '냐 베신 어 더우', k: '화장실이 어디예요?' },
      { n: 'Cảm ơn Chúa', p: '깜 언 쭈아', k: '하나님 감사합니다' },
      { n: 'Tạm biệt', p: '땀 비엣', k: '안녕히 가세요' }
    ],
    emg: [
      { l: '경찰', num: '113' },
      { l: '소방', num: '114' },
      { l: '구급', num: '115' }
    ],
    prep: [
      '여권 (6개월 이상 유효)',
      '항공권 · 숙소 예약 확인서 사본',
      '여행자 보험 증서',
      '모기 기피제 (뎅기열 주의)',
      '상비약 (설사약 · 소화제 · 밴드)',
      '220V 멀티탭 (둥근·납작 플러그 혼용)',
      '얇고 긴 옷 (사원·유적 예절)',
      '우비 · 접이식 우산 (우기 대비)',
      '소액 현금(동) · 물티슈'
    ],
    guide: [
      '오토바이와 자전거가 많습니다. 길을 건널 때 좌우를 꼭 확인하세요.',
      '사원·유적에서는 어깨와 무릎을 가리고, 촬영 금지 표지를 지키세요.',
      '가이드·기사·식당에서 소액 팁이 관행입니다.',
      '물은 생수를, 얼음은 식당에서 나온 것을 드세요.',
      '시장에서는 흥정이 흔하지만, 큰 상점에서는 하지 않습니다.',
      '팀 단위로 다니고 귀중품은 몸 앞쪽에 두세요.'
    ]
  },
  ph: {
    code: 'ph', flag: '🇵🇭', name: '필리핀 (영어)', lang: 'en-PH',
    phrases: [
      { n: 'Good morning! / Good afternoon!', p: '굿 모닝 / 굿 애프터눈', k: '안녕하세요' },
      { n: "Nice to meet you. I'm from South Korea.", p: '나이스 투 미트 유. 아임 프롬 사우스 코리아', k: '반갑습니다. 한국에서 왔어요' },
      { n: "I'm a Christian.", p: '아임 어 크리스천', k: '저는 그리스도인입니다' },
      { n: 'Jesus loves you.', p: '지저스 러브즈 유', k: '예수님께서 당신을 사랑하십니다' },
      { n: 'May I pray with you?', p: '메이 아이 프레이 위드 유', k: '함께 기도해도 될까요?' },
      { n: 'Where is the church?', p: '웨어 이즈 더 처치', k: '교회가 어디예요?' },
      { n: 'Thank you so much.', p: '땡큐 소 머치', k: '정말 감사합니다' },
      { n: 'Excuse me. / Sorry.', p: '익스큐즈 미 / 쏘리', k: '실례합니다 · 죄송합니다' },
      { n: 'How much is this?', p: '하우 머치 이즈 디스', k: '이거 얼마예요?' },
      { n: 'Where is the restroom?', p: '웨어 이즈 더 레스트룸', k: '화장실이 어디예요?' },
      { n: 'God bless you.', p: '갓 블레스 유', k: '하나님의 축복이 있기를' },
      { n: 'See you tomorrow!', p: '씨 유 투모로', k: '내일 봐요!' }
    ],
    emg: [
      { l: '긴급 (경찰 · 소방 · 구급)', num: '911' },
      { l: '경찰 핫라인', num: '117' }
    ],
    prep: [
      '여권 (6개월 이상 유효)',
      '항공권 · 숙소 예약 확인서 사본',
      '여행자 보험 증서',
      '상비약 (해열 · 소화 · 밴드)',
      '모기 기피제 · 자외선 차단제',
      '접이식 우산 (스콜 대비)',
      '220V 멀티탭 (납작 2핀 위주)',
      '소액 현금(페소) · 카드',
      '영어 전도지 · 초대장'
    ],
    guide: [
      '영어가 널리 통합니다. 천천히 또박또박 말하면 잘 알아듣습니다.',
      '가톨릭 문화권이라 일요일 미사 시간에는 교통이 붐빕니다.',
      '"Kuya(형)·Ate(누나)" 같은 호칭이 친근하게 쓰입니다.',
      '팁은 10% 안팎이 관행입니다.',
      '야간 이동은 팀 단위로 하고 귀중품은 몸 앞쪽에 두세요.',
      '더위와 습도가 높습니다. 물을 자주 드세요.'
    ]
  },
  tw: {
    code: 'tw', flag: '🇹🇼', name: '대만 (중국어)', lang: 'zh-TW',
    phrases: [
      { n: '你好', p: '니하오', k: '안녕하세요' },
      { n: '我是從韓國來的', p: '워 스 총 한궈 라이 더', k: '저는 한국에서 왔습니다' },
      { n: '我是基督徒', p: '워 스 지두투', k: '저는 그리스도인입니다' },
      { n: '耶穌愛你', p: '예수 아이 니', k: '예수님께서 당신을 사랑하십니다' },
      { n: '我們一起禱告好嗎', p: '워먼 이치 다오가오 하오 마', k: '함께 기도해도 될까요?' },
      { n: '教會在哪裡', p: '지아오후이 짜이 나리', k: '교회가 어디예요?' },
      { n: '謝謝', p: '시에시에', k: '감사합니다' },
      { n: '不好意思', p: '부하오이쓰', k: '실례합니다 · 죄송합니다' },
      { n: '多少錢', p: '뚜오샤오 치엔', k: '얼마예요?' },
      { n: '廁所在哪裡', p: '처쑤오 짜이 나리', k: '화장실이 어디예요?' },
      { n: '上帝祝福你', p: '샹디 주푸 니', k: '하나님의 축복이 있기를' },
      { n: '明天見', p: '밍티엔 지엔', k: '내일 봐요' }
    ],
    emg: [
      { l: '경찰', num: '110' },
      { l: '소방 · 구급', num: '119' },
      { l: '관광 상담 핫라인', num: '0800-011-765' }
    ],
    prep: [
      '여권 (6개월 이상 유효)',
      '항공권 · 숙소 예약 확인서 사본',
      '여행자 보험 증서',
      '돼지코 어댑터 (대만 110V · A타입)',
      '상비약 (감기 · 소화 · 밴드)',
      '접이식 우산 (비가 잦음)',
      '교통카드 (悠遊卡) · 소액 현금',
      '얇은 겉옷 (실내 냉방 강함)'
    ],
    guide: [
      '대만은 110V·A형 콘센트라 돼지코가 필요합니다.',
      '지하철(捷運) 안에서는 음식과 음료를 먹지 않습니다.',
      '사원·교회를 방문할 때는 조용히 하고, 촬영 전에 양해를 구하세요.',
      '표준 중국어와 대만어가 모두 통하고, 젊은 층은 영어도 어느 정도 합니다.',
      '팁 문화가 거의 없습니다.',
      '길거리 음식은 위생이 좋은 가게를 고르고, 생수는 편의점 것을 드세요.'
    ]
  },
  us: {
    code: 'us', flag: '🇺🇸', name: '영어권', lang: 'en-US',
    phrases: [
      { n: 'Hello! / Good morning!', p: '헬로 / 굿 모닝', k: '안녕하세요' },
      { n: "Nice to meet you. I'm from South Korea.", p: '나이스 투 미트 유. 아임 프롬 사우스 코리아', k: '반갑습니다. 한국에서 왔어요' },
      { n: "I'm a Christian.", p: '아임 어 크리스천', k: '저는 그리스도인입니다' },
      { n: 'Jesus loves you.', p: '지저스 러브즈 유', k: '예수님께서 당신을 사랑하십니다' },
      { n: 'May I pray with you?', p: '메이 아이 프레이 위드 유', k: '함께 기도해도 될까요?' },
      { n: 'Is there a church nearby?', p: '이즈 데어 어 처치 니어바이', k: '근처에 교회가 있나요?' },
      { n: 'Thank you so much.', p: '땡큐 소 머치', k: '정말 감사합니다' },
      { n: 'Excuse me. / Sorry.', p: '익스큐즈 미 / 쏘리', k: '실례합니다 · 죄송합니다' },
      { n: 'How much is this?', p: '하우 머치 이즈 디스', k: '이거 얼마예요?' },
      { n: 'Where is the restroom?', p: '웨어 이즈 더 레스트룸', k: '화장실이 어디예요?' },
      { n: 'God bless you.', p: '갓 블레스 유', k: '하나님의 축복이 있기를' },
      { n: 'Have a blessed day!', p: '해브 어 블레스트 데이', k: '복된 하루 보내세요!' }
    ],
    emg: [
      { l: '긴급 (미국 · 캐나다)', num: '911' },
      { l: '긴급 (유럽 · 영국)', num: '112' }
    ],
    prep: [
      '여권 · 비자/ESTA 확인',
      '항공권 · 숙소 예약 확인서 사본',
      '여행자 보험 증서',
      '전원 어댑터 (미국·캐나다 110V / 영국·호주 230V)',
      '상비약 (처방약은 영문 처방전과 함께)',
      '해외 결제 카드 · 소액 현금',
      '영어 전도지 · 초대장',
      '얇은 겉옷 (실내 냉난방 강함)'
    ],
    guide: [
      '먼저 인사하고 스몰토크를 나누면 마음이 빨리 열립니다.',
      '"How are you?"에는 "Good, thanks. How about you?" 정도로 답합니다.',
      '미국은 팁이 15~20%로 생활 문화입니다. 계산서에 팁 칸이 있습니다.',
      '약속 시간을 지키고, 초대받으면 5분 안에 도착하는 것이 좋습니다.',
      '사람 얼굴·집을 촬영할 때는 꼭 허락을 구하세요.',
      '교회 방문 시 편하게 입되, 너무 짧은 옷은 피하세요.'
    ]
  }
};

/* --------------------------------------------------------------- 상태 */
function blank() {
  return {
    church: '', team: '', start: '', end: '',
    country: 'jp', countryName: '일본', lang: 'ja-JP',
    phrases: [],
    days: [{ d: '1일차', date: '', items: [{ t: '', c: '' }] }],
    places: [{ name: '', q: '' }],
    prep: [], guide: [], emg: []
  };
}
let S = blank();

function saveDraft() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 없음 */ }
}
function restoreDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (!d || typeof d !== 'object') return false;
    S = Object.assign(blank(), d);
    S.phrases = Array.isArray(S.phrases) ? S.phrases : [];
    S.days = Array.isArray(S.days) && S.days.length ? S.days : blank().days;
    S.days.forEach((day) => { day.items = Array.isArray(day.items) && day.items.length ? day.items : [{ t: '', c: '' }]; });
    S.places = Array.isArray(S.places) && S.places.length ? S.places : blank().places;
    S.prep = Array.isArray(S.prep) ? S.prep : [];
    S.guide = Array.isArray(S.guide) ? S.guide : [];
    S.emg = Array.isArray(S.emg) ? S.emg : [];
    return true;
  } catch (e) { return false; }
}

function applyPreset(code, force) {
  const p = PRESETS[code];
  if (!p) return;
  S.country = code;
  S.countryName = p.name;
  S.lang = p.lang;
  S.emg = p.emg.map((x) => ({ l: x.l, num: x.num }));
  if (force || !S.phrases.some((x) => x && x.n)) S.phrases = p.phrases.map((x) => ({ n: x.n, p: x.p, k: x.k }));
  if (force || !S.prep.some(Boolean)) S.prep = p.prep.slice();
  if (force || !S.guide.some(Boolean)) S.guide = p.guide.slice();
}

/* 데이터 정리 (빈 줄 제거 + 앞뒤 공백) */
function cleanData() {
  const txt = (v) => String(v == null ? '' : v).trim();
  const days = (S.days || []).map((d, i) => ({
    d: txt(d.d) || `${i + 1}일차`,
    date: d.date || '',
    items: (d.items || []).map((it) => ({ t: txt(it.t), c: txt(it.c) })).filter((it) => it.c)
  }));
  const nonEmptyDays = days.filter((d) => d.items.length);
  return {
    v: 2,
    church: txt(S.church),
    team: txt(S.team),
    start: S.start || '',
    end: S.end || '',
    country: S.country || '',
    countryName: txt(S.countryName),
    lang: S.lang || '',
    phrases: (S.phrases || []).map((p) => ({ n: txt(p.n), p: txt(p.p), k: txt(p.k) })).filter((p) => p.n),
    days: nonEmptyDays.length ? nonEmptyDays : days.slice(0, 1),
    places: (S.places || []).map((p) => ({ name: txt(p.name), q: txt(p.q) })).filter((p) => p.name || p.q),
    prep: (S.prep || []).map(txt).filter(Boolean),
    guide: (S.guide || []).map(txt).filter(Boolean),
    emg: (S.emg || []).map((e) => ({ l: txt(e.l), num: txt(e.num) })).filter((e) => e.num)
  };
}

/* --------------------------------------------------- 압축 / 링크 (deflate-raw) */
function bytesToB64url(bytes) {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlToBytes(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function encodeTeam(data) {
  const raw = new TextEncoder().encode(JSON.stringify(data));
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const buf = new Uint8Array(await new Response(stream).arrayBuffer());
      return 'z' + bytesToB64url(buf);
    } catch (e) { /* 아래 무압축으로 */ }
  }
  return 'u' + bytesToB64url(raw);
}
async function decodeTeam(token) {
  const kind = token.charAt(0);
  const bytes = b64urlToBytes(token.slice(1));
  if (kind === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('이 브라우저에서는 이 링크를 열 수 없어요. 브라우저를 업데이트해 주세요.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return JSON.parse(await new Response(stream).text());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function selfBase() {
  if (location.protocol === 'file:' || STANDALONE) return PUBLIC_BASE;
  return location.href.split('#')[0];
}

/* ====================================================================== 빌더 */
function renderMeta() {
  document.querySelectorAll('[data-meta]').forEach((el) => {
    const k = el.dataset.meta;
    if (k === 'country') { el.value = S.country || 'jp'; return; }
    el.value = S[k] == null ? '' : S[k];
  });
  const box = $('#customBox');
  if (box) box.hidden = (S.country !== 'custom');
}

function renderPhrases() {
  const box = $('#phraseRows');
  if (!box) return;
  const rows = S.phrases || [];
  if (!rows.length) {
    box.innerHTML = '<p class="empty">아직 회화가 없어요. 위에서 나라를 고르면 기본 회화가 채워집니다.</p>';
    return;
  }
  box.innerHTML = rows.map((p, i) => `
    <div class="row-card">
      <div class="row-head">
        <span class="row-idx">${i + 1}</span>
        <button class="icon-btn" type="button" data-act="del-phrase" data-i="${i}" aria-label="삭제">✕</button>
      </div>
      <input class="in" type="text" data-list="phrases" data-i="${i}" data-k="n" value="${esc(p.n)}" placeholder="원어 (예: こんにちは)" />
      <input class="in" type="text" data-list="phrases" data-i="${i}" data-k="p" value="${esc(p.p)}" placeholder="한국어 발음 (예: 콘니치와)" />
      <input class="in" type="text" data-list="phrases" data-i="${i}" data-k="k" value="${esc(p.k)}" placeholder="뜻 (예: 안녕하세요)" />
    </div>`).join('');
}

function renderDays() {
  const box = $('#dayRows');
  if (!box) return;
  box.innerHTML = (S.days || []).map((d, i) => {
    const items = (d.items || []).map((it, j) => `
      <div class="time-row">
        <input class="in time" type="text" data-day="${i}" data-item="${j}" data-ik="t" value="${esc(it.t)}" placeholder="12:30" inputmode="numeric" />
        <input class="in grow" type="text" data-day="${i}" data-item="${j}" data-ik="c" value="${esc(it.c)}" placeholder="교회 집합" />
        <button class="icon-btn" type="button" data-act="del-item" data-i="${i}" data-j="${j}" aria-label="삭제">✕</button>
      </div>`).join('');
    return `
    <div class="day-card">
      <div class="day-head">
        <input class="in day-name" type="text" data-day="${i}" data-dk="d" value="${esc(d.d)}" placeholder="${i + 1}일차" />
        <input class="in day-date" type="date" data-day="${i}" data-dk="date" value="${esc(d.date)}" />
        <button class="icon-btn" type="button" data-act="del-day" data-i="${i}" aria-label="일차 삭제">✕</button>
      </div>
      ${items}
      <div class="day-foot">
        <button class="btn soft sm" type="button" data-act="add-item" data-i="${i}">+ 일정 추가</button>
        <button class="btn soft sm" type="button" data-act="bulk" data-i="${i}">📋 여러 줄 붙여넣기</button>
      </div>
      <div class="bulk" id="bulk-${i}" hidden>
        <textarea class="in" id="bulkText-${i}" rows="4" placeholder="12:30 교회 집합&#10;14:00 인천공항 도착&#10;19:00 숙소 체크인"></textarea>
        <button class="btn primary sm" type="button" data-act="bulk-apply" data-i="${i}">일정에 넣기</button>
      </div>
    </div>`;
  }).join('');
}

function mapsUrl(q) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q || '');
}

function renderPlaces() {
  const box = $('#placeRows');
  if (!box) return;
  const rows = S.places || [];
  if (!rows.length) { box.innerHTML = '<p class="empty">아직 장소가 없어요.</p>'; return; }
  box.innerHTML = rows.map((p, i) => `
    <div class="row-card">
      <div class="row-head">
        <span class="row-idx">📍</span>
        <button class="icon-btn" type="button" data-act="del-place" data-i="${i}" aria-label="삭제">✕</button>
      </div>
      <input class="in" type="text" data-list="places" data-i="${i}" data-k="name" value="${esc(p.name)}" placeholder="장소명 (예: 하카타역)" />
      <input class="in" type="text" data-list="places" data-i="${i}" data-k="q" value="${esc(p.q)}" placeholder="주소 또는 검색어 (예: Hakata Station Fukuoka)" />
    </div>`).join('');
}

function renderSimpleRows(sel, listName, placeholder, act) {
  const box = $(sel);
  if (!box) return;
  const rows = S[listName] || [];
  if (!rows.length) { box.innerHTML = `<p class="empty">아직 항목이 없어요.</p>`; return; }
  box.innerHTML = rows.map((v, i) => `
    <div class="time-row">
      <input class="in grow" type="text" data-list="${listName}" data-i="${i}" value="${esc(v)}" placeholder="${placeholder}" />
      <button class="icon-btn" type="button" data-act="${act}" data-i="${i}" aria-label="삭제">✕</button>
    </div>`).join('');
}

function renderEmg() {
  const box = $('#emgRows');
  if (!box) return;
  const rows = S.emg || [];
  if (!rows.length) { box.innerHTML = '<p class="empty">아직 응급번호가 없어요.</p>'; return; }
  box.innerHTML = rows.map((e, i) => `
    <div class="time-row">
      <input class="in emg-name" type="text" data-list="emg" data-i="${i}" data-k="l" value="${esc(e.l)}" placeholder="경찰" />
      <input class="in emg-num" type="text" data-list="emg" data-i="${i}" data-k="num" value="${esc(e.num)}" placeholder="110" inputmode="tel" />
      <button class="icon-btn" type="button" data-act="del-emg" data-i="${i}" aria-label="삭제">✕</button>
    </div>`).join('');
}

function renderAll() {
  renderMeta();
  renderPhrases();
  renderDays();
  renderPlaces();
  renderSimpleRows('#prepRows', 'prep', '예) 여권 (6개월 이상 유효)', 'del-prep');
  renderSimpleRows('#guideRows', 'guide', '예) 지하철 안에서는 통화를 삼가요', 'del-guide');
  renderEmg();
}

/* ------------------------------------------------------------ 빌더 이벤트 */
function findList(name) { return S[name] || (S[name] = []); }

function bindBuilder() {
  const builder = $('#builder');

  builder.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.meta) {
      if (t.dataset.meta === 'country') return;
      if (t.dataset.meta === 'start') {
        const oldStart = parseISO(S.start);
        S.start = t.value;
        shiftDayDates(oldStart, parseISO(t.value));
      } else {
        S[t.dataset.meta] = t.value;
      }
      saveDraft();
      return;
    }
    if (t.dataset.list) {
      const list = findList(t.dataset.list);
      const i = +t.dataset.i;
      if (!list[i]) return;
      if (t.dataset.k) list[i][t.dataset.k] = t.value;
      else list[i] = t.value;
      saveDraft();
      return;
    }
    if (t.dataset.day !== undefined && t.dataset.dk) {
      const d = S.days[+t.dataset.day];
      if (d) d[t.dataset.dk] = t.value;
      saveDraft();
      return;
    }
    if (t.dataset.day !== undefined) {
      const d = S.days[+t.dataset.day];
      if (d && d.items[+t.dataset.item]) d.items[+t.dataset.item][t.dataset.ik] = t.value;
      saveDraft();
    }
  });

  builder.addEventListener('change', (e) => {
    if (e.target.id === 'countrySel') onCountryChange(e.target.value);
  });

  builder.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    const i = b.dataset.i !== undefined ? +b.dataset.i : -1;
    const j = b.dataset.j !== undefined ? +b.dataset.j : -1;

    switch (a) {
      case 'sample': fillSample(); break;
      case 'go-share': $('#sec5').scrollIntoView({ behavior: 'smooth', block: 'start' }); break;

      case 'add-phrase': S.phrases.push({ n: '', p: '', k: '' }); renderPhrases(); saveDraft();
        focusLast('#phraseRows'); break;
      case 'del-phrase': S.phrases.splice(i, 1); renderPhrases(); saveDraft(); break;

      case 'add-day': {
        const n = S.days.length + 1;
        let date = '';
        const st = parseISO(S.start);
        if (st) { const dd = addDays(st, n - 1); date = `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}-${String(dd.getDate()).padStart(2, '0')}`; }
        S.days.push({ d: `${n}일차`, date, items: [{ t: '', c: '' }] });
        renderDays(); saveDraft();
        break;
      }
      case 'del-day': {
        if (S.days.length <= 1) { toast('마지막 일차는 지울 수 없어요'); break; }
        S.days.splice(i, 1); renderDays(); saveDraft();
        break;
      }
      case 'add-item': S.days[i].items.push({ t: '', c: '' }); renderDays(); saveDraft(); break;
      case 'del-item': S.days[i].items.splice(j, 1);
        if (!S.days[i].items.length) S.days[i].items.push({ t: '', c: '' });
        renderDays(); saveDraft(); break;
      case 'bulk': {
        const box = document.getElementById('bulk-' + i);
        if (box) { box.hidden = !box.hidden; if (!box.hidden) document.getElementById('bulkText-' + i).focus(); }
        break;
      }
      case 'bulk-apply': {
        const ta = document.getElementById('bulkText-' + i);
        const lines = (ta ? ta.value : '').split('\n').map((s) => s.trim()).filter(Boolean);
        if (!lines.length) { toast('붙여넣은 줄이 없어요'); break; }
        const parsed = lines.map((line) => {
          const m = line.match(/^(\d{1,2})\s*[:.]\s*(\d{2})\s+(.+)$/);
          if (m) return { t: `${m[1].padStart(2, '0')}:${m[2]}`, c: m[3].trim() };
          return { t: '', c: line };
        });
        S.days[i].items = S.days[i].items.filter((it) => it.c || it.t).concat(parsed);
        renderDays(); saveDraft();
        toast(`${parsed.length}개 일정을 넣었어요`);
        break;
      }

      case 'add-place': S.places.push({ name: '', q: '' }); renderPlaces(); saveDraft(); break;
      case 'del-place': S.places.splice(i, 1); renderPlaces(); saveDraft(); break;

      case 'add-prep': S.prep.push(''); renderSimpleRows('#prepRows', 'prep', '예) 여권 (6개월 이상 유효)', 'del-prep'); saveDraft();
        focusLast('#prepRows'); break;
      case 'del-prep': S.prep.splice(i, 1); renderSimpleRows('#prepRows', 'prep', '예) 여권 (6개월 이상 유효)', 'del-prep'); saveDraft(); break;
      case 'add-guide': S.guide.push(''); renderSimpleRows('#guideRows', 'guide', '예) 지하철 안에서는 통화를 삼가요', 'del-guide'); saveDraft();
        focusLast('#guideRows'); break;
      case 'del-guide': S.guide.splice(i, 1); renderSimpleRows('#guideRows', 'guide', '예) 지하철 안에서는 통화를 삼가요', 'del-guide'); saveDraft(); break;

      case 'add-emg': S.emg.push({ l: '', num: '' }); renderEmg(); saveDraft(); break;
      case 'del-emg': S.emg.splice(i, 1); renderEmg(); saveDraft(); break;

      case 'fill-preset': fillPreset(); break;
      case 'reset-all': resetAll(); break;

      case 'share': doShare(b); break;
      case 'copy-link': copyLink(); break;
      case 'copy-kakao': copyKakao(); break;
      case 'preview': doPreview(); break;
      case 'save-html': saveStandalone(b); break;
      case 'save-json': saveJson(); break;
      case 'load-json': $('#jsonFile').click(); break;
      default: break;
    }
  });

  const fileInput = $('#jsonFile');
  if (fileInput) {
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = () => {
        try {
          const d = JSON.parse(String(fr.result));
          if (!d || typeof d !== 'object') throw new Error('형식');
          S = Object.assign(blank(), d);
          S.phrases = Array.isArray(S.phrases) ? S.phrases : [];
          S.days = Array.isArray(S.days) && S.days.length ? S.days : blank().days;
          S.days.forEach((day) => { day.items = Array.isArray(day.items) && day.items.length ? day.items : [{ t: '', c: '' }]; });
          S.places = Array.isArray(S.places) && S.places.length ? S.places : blank().places;
          S.prep = Array.isArray(S.prep) ? S.prep : [];
          S.guide = Array.isArray(S.guide) ? S.guide : [];
          S.emg = Array.isArray(S.emg) ? S.emg : [];
          renderAll(); saveDraft();
          toast('불러왔어요. 내용을 확인해 보세요');
        } catch (err) {
          toast('JSON 파일을 읽을 수 없어요');
        }
      };
      fr.readAsText(f);
      fileInput.value = '';
    });
  }
}

/* 기간(시작일)을 바꾸면, 시작일 기준으로 이어져 있던 일차 날짜도 함께 옮겨 줍니다 */
function shiftDayDates(oldStart, newStart) {
  if (!oldStart || !newStart) return;
  const days = S.days || [];
  if (!days.length) return;
  const sequential = days.every((d, i) => sameDay(parseISO(d.date), addDays(oldStart, i)));
  if (!sequential) return;
  days.forEach((d, i) => { d.date = isoOf(addDays(newStart, i)); });
  renderDays();
}

function focusLast(sel) {
  const box = $(sel);
  if (!box) return;
  const inputs = box.querySelectorAll('input');
  if (inputs.length) inputs[inputs.length - 1].focus();
}

function onCountryChange(code) {
  const customBox = $('#customBox');
  if (code === 'custom') {
    S.country = 'custom';
    if (customBox) customBox.hidden = false;
    saveDraft();
    return;
  }
  if (customBox) customBox.hidden = true;
  const p = PRESETS[code];
  if (!p) return;
  const hadPhrases = (S.phrases || []).some((x) => x && x.n);
  S.country = code;
  S.countryName = p.name;
  S.lang = p.lang;
  S.emg = p.emg.map((x) => ({ l: x.l, num: x.num }));
  if (!hadPhrases) S.phrases = p.phrases.map((x) => ({ n: x.n, p: x.p, k: x.k }));
  if (!S.prep.some(Boolean)) S.prep = p.prep.slice();
  if (!S.guide.some(Boolean)) S.guide = p.guide.slice();
  renderAll();
  saveDraft();
  if (hadPhrases) {
    toast(`${p.flag} ${p.name} — 응급번호를 바꿨어요. 회화·준비물은 '🔄 기본 자료 다시 채우기'로 바꿀 수 있어요`, 3600);
  } else {
    toast(`${p.flag} ${p.name} 기본 회화 ${p.phrases.length}문장을 채웠어요`);
  }
}

async function fillPreset() {
  const code = S.country;
  if (code === 'custom' || !PRESETS[code]) { toast('나라를 먼저 골라 주세요'); return; }
  const p = PRESETS[code];
  if ((S.phrases || []).some((x) => x && x.n)) {
    const ok = await askConfirm(`${p.flag} ${p.name} 기본 자료로 회화·응급번호·준비물·에티켓을 새로 채울까요? 지금 적은 내용은 사라집니다.`, '새로 채우기');
    if (!ok) return;
  }
  applyPreset(code, true);
  renderAll();
  saveDraft();
  toast(`${p.flag} ${p.name} 기본 자료로 채웠어요`);
}

async function resetAll() {
  const ok = await askConfirm('지금 적은 내용을 모두 지우고 처음부터 시작할까요?', '모두 지우기');
  if (!ok) return;
  S = blank();
  applyPreset('jp', true);
  renderAll();
  saveDraft();
  toast('처음 상태로 돌아왔어요');
}

function fillSample() {
  const p = PRESETS.jp;
  S = blank();
  S.church = '맑은물속교회';
  S.team = '후쿠오카 선교팀';
  S.start = '2027-01-18';
  S.end = '2027-01-22';
  applyPreset('jp', true);
  S.days = [
    { d: '1일차', date: '2027-01-18', items: [
      { t: '12:30', c: '교회 집합 · 짐 확인 · 기도' },
      { t: '14:00', c: '인천공항 도착 · 체크인' },
      { t: '17:30', c: '후쿠오카 공항 도착' },
      { t: '19:00', c: '숙소 체크인 · 저녁 식사' },
      { t: '21:00', c: '팀 모임 · 기도회' }
    ] },
    { d: '2일차', date: '2027-01-19', items: [
      { t: '07:30', c: '아침 식사 · 큐티' },
      { t: '09:30', c: '현지 교회 방문 · 예배' },
      { t: '12:00', c: '점심 식사' },
      { t: '14:00', c: '텐진 거리 전도' },
      { t: '18:30', c: '저녁 · 팀 나눔' }
    ] },
    { d: '3일차', date: '2027-01-20', items: [
      { t: '08:00', c: '큐티 · 팀 기도' },
      { t: '10:00', c: '하카타 · 나카스 전도' },
      { t: '13:00', c: '점심 식사' },
      { t: '15:00', c: '노숙인 사역 · 나눔' },
      { t: '19:00', c: '팀별 나눔 · 기도제목' }
    ] },
    { d: '4일차', date: '2027-01-21', items: [
      { t: '09:00', c: '오호리 공원 전도' },
      { t: '12:00', c: '점심 식사' },
      { t: '14:00', c: '현지 교회 교제 · 간증' },
      { t: '18:00', c: '환송 예배' }
    ] },
    { d: '5일차', date: '2027-01-22', items: [
      { t: '08:00', c: '짐 정리 · 숙소 정리' },
      { t: '10:00', c: '공항 이동' },
      { t: '13:40', c: '인천 도착' },
      { t: '16:00', c: '교회 도착 · 해산' }
    ] }
  ];
  S.places = [
    { name: '하카타역', q: 'Hakata Station Fukuoka' },
    { name: '텐진 지하상가', q: 'Tenjin Underground Mall Fukuoka' },
    { name: '오호리 공원', q: 'Ohori Park Fukuoka' },
    { name: '후쿠오카 공항', q: 'Fukuoka Airport' }
  ];
  renderAll();
  saveDraft();
  toast('후쿠오카 샘플을 채웠어요. 자유롭게 고쳐 보세요!', 3200);
  $('#sec2').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* --------------------------------------------------------------- 공유 */
async function ensureData() {
  const data = cleanData();
  if (!data.team && !data.church) {
    toast('팀명이나 교회명을 먼저 넣어 주세요');
    $('#sec1').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return null;
  }
  return data;
}

async function makeShareUrl() {
  const data = await ensureData();
  if (!data) return null;
  const token = await encodeTeam(data);
  return { url: selfBase() + '#team=' + token, data, token };
}

async function doShare(btn) {
  if (btn) btn.disabled = true;
  try {
    const res = await makeShareUrl();
    if (!res) return;
    const box = $('#linkBox');
    box.hidden = false;
    $('#linkOut').value = res.url;
    const len = res.url.length;
    $('#linkLen').textContent = `${len.toLocaleString()}자${len > 3200 ? ' · 조금 길어요' : ''}`;
    toast('팀 공유 링크를 만들었어요. 복사해서 팀에 보내세요.', 3200);
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    toast('링크를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요');
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e2) { return false; }
  }
}

async function copyLink() {
  const v = $('#linkOut').value;
  if (!v) { toast('먼저 링크를 만들어 주세요'); return; }
  const ok = await copyText(v);
  toast(ok ? '📋 링크를 복사했어요' : '복사가 안 되면 링크를 길게 눌러 선택해 주세요');
}

function kakaoMessage(url) {
  const data = cleanData();
  const name = [data.church, data.team].filter(Boolean).join(' ') || '우리 선교팀';
  const period = periodPlain(data.start, data.end);
  const lines = [];
  lines.push(`🌏 ${name} 아웃리치 앱이 나왔어요`);
  lines.push('');
  if (period) lines.push(`📅 ${period}`);
  if (period) lines.push('');
  lines.push('현지 회화 · 일정 · 지도 · 준비물을 한 화면에서 볼 수 있어요.');
  lines.push('');
  lines.push(`▶ ${url}`);
  lines.push('');
  lines.push("- 🔊 '듣기'로 발음을 듣고, 🎴 '보여주기'로 큰 글씨를 현지인에게 보여 줄 수 있어요.");
  lines.push("- 📅 '일정·지도' 탭에서 장소를 누르면 구글 지도로 바로 열립니다.");
  lines.push("- 🧳 '준비·에티켓' 탭에서 챙길 것을 체크해 두세요.");
  lines.push('');
  lines.push('링크를 홈 화면에 추가해 두면 더 편해요. 함께 기도하며 준비해요 🙏');
  return lines.join('\n');
}

async function copyKakao() {
  const v = $('#linkOut').value;
  if (!v) { toast('먼저 링크를 만들어 주세요'); return; }
  const ok = await copyText(kakaoMessage(v));
  toast(ok ? '💬 카톡에 붙여 넣을 안내문을 복사했어요' : '복사가 안 되면 다시 시도해 주세요');
}

async function doPreview() {
  const data = await ensureData();
  if (!data) return;
  const token = await encodeTeam(data);
  const target = '#team=' + token;
  if (location.hash === target) {
    openFromToken(token);
  } else {
    location.hash = target;
  }
}

/* ------------------------------------------------------- 단독 HTML 저장 */
function downloadBlob(content, filename, type) {
  const blob = (content instanceof Blob) ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
}

function safeName() {
  const base = (S.team || S.church || '선교팀').trim() || '선교팀';
  return base.replace(/[\\/:*?"<>|\n\r]/g, '').slice(0, 40);
}

async function fetchLocalText(rel) {
  try {
    const r = await fetch(rel, { cache: 'no-store' });
    if (r.ok) return await r.text();
  } catch (e) { /* 아래 대체 경로 */ }
  return '';
}

async function saveStandalone(btn) {
  const data = await ensureData();
  if (!data) return;
  if (btn) btn.disabled = true;
  try {
    let html = await fetchLocalText(location.pathname || 'index.html');
    if (!html || html.indexOf('선교팀 앱 메이커') < 0 && html.indexOf('app.js') < 0) {
      html = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
    }
    let css = await fetchLocalText('style.css');
    let js = await fetchLocalText('app.js');
    if (!css) {
      const st = document.querySelector('style[data-inline]');
      css = st ? st.textContent : '';
    }
    if (css) html = html.replace(/<link[^>]*href="style\.css"[^>]*>/i, () => `<style>\n${css}\n</style>`);
    if (js) html = html.replace(/<script[^>]*src="app\.js"[^>]*>\s*<\/script>/i, () => '<script>\n' + js + '\n<\/script>');
    const payload = JSON.stringify(data).replace(/</g, '\\u003c');
    const inject = '<script>window.__EMBED__=' + payload + ';window.__STANDALONE__=true;<\/script>\n';
    if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, () => inject + '</head>');
    else html = inject + html;

    downloadBlob(html, `${safeName()}_팀앱.html`, 'text/html;charset=utf-8');
    toast('💾 단독 HTML로 저장했어요. 파일 하나로 열립니다.', 3200);
  } catch (e) {
    toast('저장하지 못했어요. 잠시 뒤 다시 시도해 주세요');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function saveJson() {
  const data = cleanData();
  downloadBlob(JSON.stringify(data, null, 2), `${safeName()}_팀앱.json`, 'application/json;charset=utf-8');
  toast('⬇️ JSON으로 내보냈어요');
}

/* ====================================================================== 뷰어 */
let V = null;
const VS = { tab: 'phrases', day: 0, learned: new Set(), prep: new Set(), board: 0 };

function teamKey(data) {
  const s = JSON.stringify(data);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return 'mam.t' + h.toString(36);
}
function loadSet(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch (e) { return new Set(); }
}
function saveSet(key, set) {
  try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) { /* 무시 */ }
}

function flagOf(data) {
  const p = PRESETS[data.country];
  return p ? p.flag : '';
}

function badgeInfo() {
  const s = parseISO(V.start), e = parseISO(V.end);
  if (!s) return null;
  const t = today0();
  const diff = Math.round((s - t) / 86400000);
  if (diff > 0) return { text: 'D-' + diff, cls: '' };
  if (e && t > e) return { text: '다녀왔어요', cls: 'past' };
  const n = Math.round((t - s) / 86400000) + 1;
  return { text: `진행 중 · ${n}일차`, cls: 'live' };
}

function todayIndex() {
  const days = V.days || [];
  const t = today0();
  const st = parseISO(V.start), en = parseISO(V.end);
  if (!st || t < st || (en && t > en)) return -1;
  const idx = Math.round((t - st) / 86400000);
  return (idx >= 0 && idx < days.length) ? idx : -1;
}

function autoDay() {
  const days = V.days || [];
  if (!days.length) return 0;
  const t = today0();
  /* 1) 일차에 적힌 날짜가 오늘인 경우 */
  for (let i = 0; i < days.length; i++) {
    const d = parseISO(days[i].date);
    if (d && sameDay(d, t)) return i;
  }
  /* 2) 선교 기간 안이면 시작일 기준 일차 (날짜를 나중에 고쳐도 맞게) */
  const ti = todayIndex();
  if (ti >= 0) return ti;
  return 0;
}

function openViewer(data, opts) {
  V = data;
  document.getElementById('builder').hidden = true;
  const vw = document.getElementById('viewer');
  vw.hidden = false;
  document.body.classList.add('viewing');
  const k = teamKey(V);
  VS.learned = loadSet(k + '.learned');
  VS.prep = loadSet(k + '.prep');
  VS.day = autoDay();
  renderViewerHeader();
  renderVPhrases();
  renderVPlan();
  renderVPrep();
  setTab((V.phrases || []).length ? 'phrases' : 'plan');
  window.scrollTo(0, 0);
}

function showBuilder() {
  closeBoard();
  document.getElementById('viewer').hidden = true;
  document.getElementById('builder').hidden = false;
  document.body.classList.remove('viewing');
  if (!S.team && !S.church) { /* 빈 상태 유지 */ }
  if (!restoreDraft()) { S = blank(); applyPreset('jp', true); }
  renderAll();
  window.scrollTo(0, 0);
}

function renderViewerHeader() {
  const church = $('#vChurch');
  const team = $('#vTeam');
  const period = $('#vPeriod');
  const country = $('#vCountry');
  const badge = $('#vBadge');

  church.textContent = V.church || '';
  team.textContent = V.team || V.church || '우리 선교팀';

  const p = periodText(V.start, V.end);
  const n = nightsText(V.start, V.end);
  period.textContent = [p, n].filter(Boolean).join(' · ');
  period.hidden = !period.textContent;

  const f = flagOf(V);
  const cn = V.countryName || '';
  country.textContent = [f, cn].filter(Boolean).join(' ');
  country.hidden = !country.textContent;

  const b = badgeInfo();
  if (b) { badge.textContent = b.text; badge.className = 'team-badge ' + b.cls; badge.hidden = false; }
  else badge.hidden = true;

  document.title = [V.team || V.church || '우리 선교팀', '아웃리치 앱'].join(' · ');
}

function renderVPhrases() {
  const list = $('#phraseList');
  const ps = V.phrases || [];
  const doneCount = ps.filter((p) => VS.learned.has(p.n)).length;
  $('#phraseCount').textContent = ps.length ? `${ps.length}문장 · 익힌 ${doneCount}` : '';
  if (!ps.length) {
    list.innerHTML = '<p class="empty">아직 회화가 없어요.</p>';
    return;
  }
  list.innerHTML = ps.map((p, i) => {
    const done = VS.learned.has(p.n);
    return `<article class="phrase ${done ? 'done' : ''}" data-i="${i}">
      <div class="phrase-native">${esc(p.n)}</div>
      ${p.p ? `<div class="phrase-pron">${esc(p.p)}</div>` : ''}
      ${p.k ? `<div class="phrase-ko">${esc(p.k)}</div>` : ''}
      <div class="phrase-actions">
        <button type="button" data-pa="say" data-i="${i}">🔊 듣기</button>
        <button type="button" class="board-btn" data-pa="board" data-i="${i}">🎴 보여주기</button>
        <button type="button" class="learn ${done ? 'on' : ''}" data-pa="learn" data-i="${i}">${done ? '✓ 익혔어요' : '익혔어요'}</button>
      </div>
    </article>`;
  }).join('');
}

function renderVPlan() {
  const days = V.days || [];
  const pills = $('#dayPills');
  const body = $('#dayBody');
  $('#dayCount').textContent = days.length ? `${days.length}일차` : '';

  if (!days.length) {
    pills.innerHTML = '';
    body.innerHTML = '<p class="empty">아직 일정이 없어요.</p>';
  } else {
    if (VS.day >= days.length) VS.day = 0;
    pills.innerHTML = days.map((d, i) => {
      const ds = d.date ? dateShort(d.date) : '';
      return `<button type="button" class="pill ${i === VS.day ? 'active' : ''}" data-day="${i}">${esc(d.d || (i + 1) + '일차')}${ds ? `<span class="pill-date">${esc(ds)}</span>` : ''}</button>`;
    }).join('');

    const d = days[VS.day];
    const rows = (d.items || []).filter((it) => it.c || it.t);
    const isToday = VS.day === todayIndex();
    const head = [d.date ? d.d || `${VS.day + 1}일차` : '', d.date ? dateLong(d.date) : '', isToday ? '오늘' : '']
      .filter(Boolean).join(' · ');
    body.innerHTML = (head ? `<p class="day-headline">${esc(head)}</p>` : '') + (rows.length
      ? `<ul class="timeline">${rows.map((it) => `
          <li>
            <span class="t-dot" aria-hidden="true"></span>
            <span class="t-time">${esc(it.t || '')}</span>
            <span class="t-text">${esc(it.c)}</span>
          </li>`).join('')}</ul>`
      : '<p class="empty">이 날은 일정이 비어 있어요.</p>');
  }

  requestAnimationFrame(() => {
    const hint = $('#pillsHint');
    if (hint && pills) hint.hidden = pills.scrollWidth <= pills.clientWidth + 2;
  });

  const places = V.places || [];
  $('#placeList').innerHTML = places.length ? places.map((pl) => {
    const q = pl.q || pl.name;
    return `<div class="place">
      <div class="place-info">
        <div class="place-name">${esc(pl.name || pl.q)}</div>
        ${pl.q && pl.name ? `<div class="place-q">${esc(pl.q)}</div>` : ''}
      </div>
      <a class="place-link" href="${esc(mapsUrl(q))}" target="_blank" rel="noopener">📍 구글 지도</a>
    </div>`;
  }).join('') : '<p class="empty">등록된 장소가 없어요.</p>';

  const emg = V.emg || [];
  $('#emgList').innerHTML = emg.length ? emg.map((e) => {
    const tel = String(e.num).replace(/[^\d+]/g, '');
    return `<div class="emg">
      <span class="emg-l">${esc(e.l || '응급')}</span>
      <a class="emg-num" href="tel:${esc(tel)}">${esc(e.num)}</a>
    </div>`;
  }).join('') : '<p class="empty">응급번호가 등록되지 않았어요.</p>';
}

function renderVPrep() {
  const prep = V.prep || [];
  const doneCount = prep.filter((t) => VS.prep.has(t)).length;
  $('#prepCount').textContent = prep.length ? `${doneCount} / ${prep.length}` : '';
  $('#prepList').innerHTML = prep.length ? prep.map((t) => {
    const on = VS.prep.has(t);
    return `<button type="button" class="check ${on ? 'on' : ''}" data-prep="${esc(t)}" aria-pressed="${on ? 'true' : 'false'}">
      <span class="box" aria-hidden="true">✓</span>
      <span class="check-t">${esc(t)}</span>
    </button>`;
  }).join('') : '<p class="empty">준비물 목록이 없어요.</p>';

  const guide = V.guide || [];
  $('#guideList').innerHTML = guide.length ? guide.map((t) => `
    <div class="guide"><span class="g-dot" aria-hidden="true">•</span><span class="g-t">${esc(t)}</span></div>`).join('')
    : '<p class="empty">에티켓 안내가 없어요.</p>';
}

function setTab(tab) {
  VS.tab = tab;
  document.querySelectorAll('.tab').forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  ['phrases', 'plan', 'prep'].forEach((t) => {
    const el = document.getElementById('view-' + t);
    if (el) el.hidden = (t !== tab);
  });
  if (tab === 'plan') requestAnimationFrame(() => {
    const pills = $('#dayPills');
    const hint = $('#pillsHint');
    if (hint && pills) hint.hidden = pills.scrollWidth <= pills.clientWidth + 2;
  });
}

/* ---- 음성 ---- */
function speakPhrase(i) {
  const p = (V.phrases || [])[i];
  if (!p) return;
  speak(p.n);
}
function speak(text) {
  if (!text) return;
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    toast('이 기기에서는 발음 듣기를 지원하지 않아요');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text));
    if (V.lang) u.lang = V.lang;
    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    if (V.lang) {
      const v = voices.find((x) => (x.lang || '').toLowerCase() === V.lang.toLowerCase())
        || voices.find((x) => (x.lang || '').toLowerCase().slice(0, 2) === V.lang.toLowerCase().slice(0, 2));
      if (v) u.voice = v;
    }
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch (e) {
    toast('발음 듣기를 시작하지 못했어요');
  }
}

/* ---- 큰 글씨 대화판 ---- */
function openBoard(i) {
  if (!(V.phrases || [])[i]) return;
  VS.board = i;
  renderBoard();
  const b = $('#board');
  b.hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeBoard() {
  const b = $('#board');
  if (!b) return;
  b.hidden = true;
  document.body.style.overflow = '';
}
function renderBoard() {
  const ps = V.phrases || [];
  const i = VS.board;
  const p = ps[i];
  if (!p) return;
  $('#boardNative').textContent = p.n || '';
  $('#boardPron').textContent = p.p || '';
  $('#boardKo').textContent = p.k || '';
  $('#boardCount').textContent = `${i + 1} / ${ps.length}`;
}
function boardStep(dir) {
  const ps = V.phrases || [];
  if (!ps.length) return;
  VS.board = (VS.board + dir + ps.length) % ps.length;
  renderBoard();
  speakPhrase(VS.board);
}

function bindViewer() {
  const vw = $('#viewer');

  vw.addEventListener('click', (e) => {
    const tab = e.target.closest('.tab');
    if (tab) { setTab(tab.dataset.tab); return; }

    const pa = e.target.closest('[data-pa]');
    if (pa) {
      const i = +pa.dataset.i;
      const act = pa.dataset.pa;
      if (act === 'say') speakPhrase(i);
      else if (act === 'board') { openBoard(i); speakPhrase(i); }
      else if (act === 'learn') {
        const p = (V.phrases || [])[i];
        if (!p) return;
        if (VS.learned.has(p.n)) VS.learned.delete(p.n);
        else VS.learned.add(p.n);
        saveSet(teamKey(V) + '.learned', VS.learned);
        const card = pa.closest('.phrase');
        if (card) {
          const on = VS.learned.has(p.n);
          card.classList.toggle('done', on);
          pa.classList.toggle('on', on);
          pa.textContent = on ? '✓ 익혔어요' : '익혔어요';
          const done = (V.phrases || []).filter((x) => VS.learned.has(x.n)).length;
          $('#phraseCount').textContent = `${(V.phrases || []).length}문장 · 익힌 ${done}`;
        }
      }
      return;
    }

    const pill = e.target.closest('.pill');
    if (pill) {
      VS.day = +pill.dataset.day;
      renderVPlan();
      return;
    }

    const chk = e.target.closest('.check');
    if (chk) {
      const t = chk.dataset.prep;
      if (VS.prep.has(t)) VS.prep.delete(t);
      else VS.prep.add(t);
      saveSet(teamKey(V) + '.prep', VS.prep);
      const on = VS.prep.has(t);
      chk.classList.toggle('on', on);
      chk.setAttribute('aria-pressed', on ? 'true' : 'false');
      const prep = V.prep || [];
      const done = prep.filter((x) => VS.prep.has(x)).length;
      $('#prepCount').textContent = `${done} / ${prep.length}`;
      return;
    }

    const card = e.target.closest('.phrase');
    if (card) speakPhrase(+card.dataset.i);
  });

  const board = $('#board');
  board.addEventListener('click', (e) => {
    const act = e.target.closest('[data-ba]');
    const body = e.target.closest('.board-body');
    if (act) {
      const a = act.dataset.ba;
      if (a === 'close') closeBoard();
      else if (a === 'prev') boardStep(-1);
      else if (a === 'next') boardStep(1);
      else if (a === 'say') speakPhrase(VS.board);
      return;
    }
    if (body) boardStep(1);
  });

  document.addEventListener('keydown', (e) => {
    if ($('#board').hidden) return;
    if (e.key === 'Escape') closeBoard();
    else if (e.key === 'ArrowRight') boardStep(1);
    else if (e.key === 'ArrowLeft') boardStep(-1);
  });

  $('#toBuilder').addEventListener('click', (e) => {
    e.preventDefault();
    if (location.hash) {
      /* file:// 로 연 단독 HTML에서는 replaceState가 막히므로 해시만 비웁니다 */
      try { history.replaceState(null, '', location.pathname + location.search); }
      catch (err) { location.hash = ''; }
    }
    showBuilder();
  });
}

/* ================================================================== 시작 */
async function openFromToken(token) {
  try {
    const data = await decodeTeam(token);
    openViewer(data, { fromLink: true });
  } catch (e) {
    const vw = $('#viewer');
    document.getElementById('builder').hidden = true;
    vw.hidden = false;
    document.body.classList.add('viewing');
    const wrap = vw.querySelector('.wrap');
    if (wrap) {
      wrap.innerHTML = `<div class="card" style="margin-top:24px">
        <h2 style="font-size:17px">링크를 열 수 없어요</h2>
        <p class="note">링크가 중간에 잘렸거나, 이 브라우저가 압축 링크를 지원하지 않을 수 있어요.<br/>카톡에서 링크를 길게 눌러 '전체 링크 복사'로 다시 받아 보시고, 그래도 안 되면 브라우저를 업데이트해 주세요.</p>
        <a class="btn primary" href="${PUBLIC_BASE}">선교팀 앱 메이커로 가기</a>
      </div>`;
    }
    console.warn('decode failed:', e && e.message);
  }
}

function boot() {
  bindBuilder();
  bindViewer();

  if (window.__EMBED__) { openViewer(window.__EMBED__); return; }

  const m = location.hash.match(/^#team=([A-Za-z0-9_-]+)$/);
  if (m) { openFromToken(m[1]); return; }

  if (!restoreDraft()) {
    S = blank();
    applyPreset('jp', true);
  }
  renderAll();
}

window.addEventListener('hashchange', () => {
  const m = location.hash.match(/^#team=([A-Za-z0-9_-]+)$/);
  if (m) openFromToken(m[1]);
  else if (!window.__EMBED__) showBuilder();
});

boot();
