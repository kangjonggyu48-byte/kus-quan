// Vercel Serverless Function: /api/search
// 한·미 전 종목 및 국내 상장 전 ETF 초고속 실시간 자동완성 검색 엔진 (v4.0)

const KRX_MASTER = [["005930", "삼성전자", "KS"], ["000660", "SK하이닉스", "KS"], ["373220", "LG에너지솔루션", "KS"], ["207940", "삼성바이오로직스", "KS"], ["005380", "현대차", "KS"], ["000270", "기아", "KS"], ["068270", "셀트리온", "KS"], ["105560", "KB금융", "KS"], ["055550", "신한지주", "KS"], ["005490", "POSCO홀딩스", "KS"], ["035420", "NAVER", "KS"], ["035720", "카카오", "KS"], ["006400", "삼성SDI", "KS"], ["051910", "LG화학", "KS"], ["028260", "삼성물산", "KS"], ["012330", "현대모비스", "KS"], ["032830", "삼성생명", "KS"], ["086790", "하나금융지주", "KS"], ["138040", "메리츠금융지주", "KS"], ["009150", "삼성전기", "KS"], ["402340", "SK스퀘어", "KS"], ["010130", "고려아연", "KS"], ["259960", "크래프톤", "KS"], ["352820", "하이브", "KS"], ["015760", "한국전력", "KS"], ["034020", "두산에너빌리티", "KS"], ["000810", "삼성화재", "KS"], ["316140", "우리금융지주", "KS"], ["024110", "기업은행", "KS"], ["017670", "SK텔레콤", "KS"], ["030200", "KT", "KS"], ["032640", "LG유플러스", "KS"], ["018260", "삼성에스디에스", "KS"], ["066570", "LG전자", "KS"], ["034220", "LG디스플레이", "KS"], ["003550", "LG", "KS"], ["034730", "SK", "KS"], ["096770", "SK이노베이션", "KS"], ["010950", "S-Oil", "KS"], ["011170", "롯데케미칼", "KS"], ["009830", "한화솔루션", "KS"], ["000880", "한화", "KS"], ["005680", "삼영전자", "KS"], ["012450", "한화에어로스페이스", "KS"], ["064350", "현대로템", "KS"], ["079550", "LIG넥스원", "KS"], ["047810", "한국항공우주", "KS"], ["272210", "한화시스템", "KS"], ["009540", "HD한국조선해양", "KS"], ["329180", "HD현대중공업", "KS"], ["042660", "한화오션", "KS"], ["010140", "삼성중공업", "KS"], ["010620", "HD현대미포", "KS"], ["443060", "HD현대마린솔루션", "KS"], ["077970", "STX엔진", "KS"], ["082740", "한화엔진", "KS"], ["103140", "풍산", "KS"], ["017960", "한국카본", "KS"], ["033500", "동성화인텍", "KS"], ["099320", "쎄트렉아이", "KQ"], ["211270", "AP위성", "KQ"], ["451760", "컨텍", "KQ"], ["462350", "이노스페이스", "KQ"], ["003570", "SNT다이내믹스", "KS"], ["013870", "지엠비코리아", "KS"], ["012410", "루미르", "KQ"], ["267260", "HD현대일렉트릭", "KS"], ["298040", "효성중공업", "KS"], ["010120", "LS ELECTRIC", "KS"], ["006260", "LS", "KS"], ["229640", "LS에코에너지", "KS"], ["001440", "대한전선", "KS"], ["000500", "가온전선", "KS"], ["052690", "한전기술", "KS"], ["051600", "한전KPS", "KS"], ["083650", "비에이치아이", "KQ"], ["103590", "일진전기", "KS"], ["033100", "제룡전기", "KQ"], ["062040", "산일전기", "KS"], ["017510", "세명전기", "KQ"], ["017040", "광명전기", "KS"], ["032820", "우리기술", "KQ"], ["006910", "보성파워텍", "KQ"], ["018680", "강원랜드", "KS"], ["094820", "일진파워", "KQ"], ["130660", "한전산업", "KS"], ["042700", "한미반도체", "KS"], ["036930", "주성엔지니어링", "KQ"], ["058470", "리노공업", "KQ"], ["403870", "HPSP", "KQ"], ["007660", "이수페타시스", "KS"], ["089030", "테크윙", "KQ"], ["240810", "원익IPS", "KQ"], ["084370", "유진테크", "KQ"], ["319660", "피에스케이", "KQ"], ["039030", "이오테크닉스", "KQ"], ["067310", "하나마이크론", "KQ"], ["222800", "심텍", "KQ"], ["353200", "대덕전자", "KS"], ["399720", "가온칩스", "KQ"], ["394280", "오픈엣지테크놀로지", "KQ"], ["094360", "칩스앤미디어", "KQ"], ["080220", "제주반도체", "KQ"], ["005290", "동진쎄미켐", "KQ"], ["357780", "솔브레인", "KQ"], ["014680", "한솔케미칼", "KS"], ["095340", "ISC", "KQ"], ["036540", "SFA반도체", "KQ"], ["131970", "두산테스나", "KQ"], ["108320", "LX세미콘", "KS"], ["000990", "DB하이텍", "KS"], ["092220", "KEC", "KS"], ["454910", "두산로보틱스", "KS"], ["086520", "에코프로", "KQ"], ["247540", "에코프로비엠", "KQ"], ["450080", "에코프로머티", "KS"], ["003670", "포스코퓨처엠", "KS"], ["066970", "엘앤에프", "KQ"], ["348370", "엔켐", "KQ"], ["005070", "코스모신소재", "KS"], ["005420", "코스모화학", "KS"], ["078600", "대주전자재료", "KQ"], ["121600", "나노신소재", "KQ"], ["022100", "포스코DX", "KS"], ["277810", "레인보우로보틱스", "KQ"], ["307950", "현대오토에버", "KS"], ["319400", "현대무벡스", "KQ"], ["348340", "뉴로메카", "KQ"], ["058610", "에스피지", "KQ"], ["108490", "로보티즈", "KQ"], ["437730", "삼현", "KQ"], ["475400", "씨메스", "KQ"], ["466100", "클로봇", "KQ"], ["090460", "비에이치", "KS"], ["196170", "알테오젠", "KQ"], ["000100", "유한양행", "KS"], ["000250", "삼천당제약", "KQ"], ["087010", "펩트론", "KQ"], ["141080", "리가켐바이오", "KQ"], ["028300", "HLB", "KQ"], ["128940", "한미약품", "KS"], ["008930", "한미사이언스", "KS"], ["006280", "녹십자", "KS"], ["069620", "대웅제약", "KS"], ["185750", "종근당", "KS"], ["326030", "SK바이오팜", "KS"], ["302440", "SK바이오사이언스", "KS"], ["328130", "루닛", "KQ"], ["338220", "뷰노", "KQ"], ["322510", "제이엘케이", "KQ"], ["315640", "딥노이드", "KQ"], ["458870", "씨어스테크놀로지", "KQ"], ["214450", "파마리서치", "KQ"], ["214150", "클래시스", "KQ"], ["145020", "휴젤", "KQ"], ["086900", "메디톡스", "KQ"], ["298380", "에이비엘바이오", "KQ"], ["039200", "오스코텍", "KQ"], ["310210", "보로노이", "KQ"], ["068760", "셀트리온제약", "KQ"], ["091990", "셀트리온헬스케어", "KQ"], ["035900", "JYP Ent.", "KQ"], ["041510", "에스엠", "KQ"], ["122870", "와이지엔터테인먼트", "KQ"], ["323410", "카카오뱅크", "KS"], ["377300", "카카오페이", "KS"], ["036570", "엔씨소프트", "KS"], ["251270", "넷마블", "KS"], ["263750", "펄어비스", "KQ"], ["112040", "위메이드", "KQ"], ["293490", "카카오게임즈", "KQ"], ["090430", "아모레퍼시픽", "KS"], ["051900", "LG생활건강", "KS"], ["278470", "에이피알", "KS"], ["003230", "삼양식품", "KS"], ["271560", "오리온", "KS"], ["097950", "CJ제일제당", "KS"], ["004170", "신세계", "KS"], ["023530", "롯데쇼핑", "KS"], ["139480", "이마트", "KS"], ["008770", "호텔신라", "KS"], ["003490", "대한항공", "KS"], ["011200", "HMM", "KS"], ["028670", "팬오션", "KS"], ["086280", "현대글로비스", "KS"], ["000720", "현대건설", "KS"], ["006360", "GS건설", "KS"], ["047040", "대우건설", "KS"], ["039490", "키움증권", "KS"], ["006800", "미래에셋증권", "KS"], ["005940", "NH투자증권", "KS"], ["016360", "삼성증권", "KS"], ["071050", "한국금융지주", "KS"], ["133690", "TIGER 미국나스닥100", "ETF"], ["379810", "KODEX 미국나스닥100TR", "ETF"], ["367380", "ACE 미국나스닥100", "ETF"], ["360750", "TIGER 미국S&P500", "ETF"], ["379800", "KODEX 미국S&P500TR", "ETF"], ["360200", "ACE 미국S&P500", "ETF"], ["433330", "SOL 미국S&P500", "ETF"], ["468380", "KIWOOM 미국S&P500모멘텀", "ETF"], ["381170", "TIGER 미국테크TOP10 INDXX", "ETF"], ["381180", "TIGER 미국필라델피아반도체나스닥", "ETF"], ["465580", "ACE 미국빅테크TOP7 Plus", "ETF"], ["480020", "ACE 미국반도체데일리타겟커버드콜(합성)", "ETF"], ["493810", "SOL 팔란티어미국채커버드콜혼합", "ETF"], ["458730", "TIGER 미국배당다우존스", "ETF"], ["489250", "KODEX 미국배당다우존스", "ETF"], ["446720", "SOL 미국배당다우존스", "ETF"], ["402970", "ACE 미국배당다우존스", "ETF"], ["441640", "KODEX 미국배당커버드콜액티브", "ETF"], ["458760", "TIGER 미국배당+7%프리미엄다우존스", "ETF"], ["474220", "TIGER 미국테크TOP10+10%프리미엄", "ETF"], ["483280", "KODEX 미국AI테크TOP10+15%프리미엄", "ETF"], ["421320", "PLUS 우주항공&UAM", "ETF"], ["449450", "PLUS K방산", "ETF"], ["463250", "TIGER K방산&우주", "ETF"], ["305720", "TIGER 2차전지테마", "ETF"], ["305540", "TIGER 2차전지소재Fn", "ETF"], ["364980", "TIGER 2차전지TOP10", "ETF"], ["305730", "KODEX 2차전지산업", "ETF"], ["462010", "KODEX 2차전지핵심소재10", "ETF"], ["396500", "TIGER Fn반도체TOP10", "ETF"], ["091160", "KODEX 반도체", "ETF"], ["471990", "KODEX AI반도체핵심장비", "ETF"], ["469150", "ACE AI반도체포커스", "ETF"], ["494670", "TIGER 조선TOP10", "ETF"], ["466920", "SOL 조선TOP3플러스", "ETF"], ["434730", "HANARO 원자력iSelect", "ETF"], ["433500", "ACE 원자력테마딥서치", "ETF"], ["487240", "KODEX AI전력핵심설비", "ETF"], ["487230", "TIGER 글로벌AI전력인프라액티브", "ETF"], ["244580", "KODEX 바이오", "ETF"], ["261070", "TIGER 코스닥150바이오테크", "ETF"], ["473460", "TIMEFOLIO K바이오액티브", "ETF"], ["122630", "KODEX 레버리지", "ETF"], ["252670", "KODEX 200선물인버스2X", "ETF"], ["114800", "KODEX 인버스", "ETF"], ["233740", "KODEX 코스닥150레버리지", "ETF"], ["251340", "KODEX 코스닥150선물인버스", "ETF"], ["229200", "KODEX 코스닥150", "ETF"], ["069500", "KODEX 200", "ETF"], ["102110", "TIGER 200", "ETF"], ["459580", "KODEX CD금리액티브(합성)", "ETF"], ["449170", "TIGER KOFR금리액티브(합성)", "ETF"], ["411060", "ACE KRX금현물", "ETF"], ["132030", "KODEX 골드선물(H)", "ETF"], ["308620", "KODEX 미국채10년선물", "ETF"], ["453850", "ACE 미국30년국채액티브(H)", "ETF"], ["476760", "ACE 미국30년국채엔화노출액티브(H)", "ETF"], ["241180", "TIGER 일본니케이225", "ETF"], ["371460", "TIGER 차이나전기차SOLACTIVE", "ETF"], ["371160", "TIGER 차이나항셍테크", "ETF"], ["453870", "TIGER 인도니프티50", "ETF"], ["465610", "RISE 미국AI밸류체인데일리고정커버드콜", "ETF"], ["441800", "TIMEFOLIO Korea플러스배당액티브", "ETF"], ["426030", "TIMEFOLIO 미국나스닥100액티브", "ETF"], ["456600", "TIMEFOLIO 글로벌AI인공지능액티브", "ETF"]];

const DEFAULT_WATCHLIST = [
  { symbol: '005930.KS', displayCode: '005930', name: '삼성전자', subName: 'KOSPI · 005930', market: 'KOSPI', currency: 'KRW' },
  { symbol: '005680.KS', displayCode: '005680', name: '삼영전자', subName: 'KOSPI · 005680', market: 'KOSPI', currency: 'KRW' },
  { symbol: '000660.KS', displayCode: '000660', name: 'SK하이닉스', subName: 'KOSPI · 000660', market: 'KOSPI', currency: 'KRW' },
  { symbol: '012450.KS', displayCode: '012450', name: '한화에어로스페이스', subName: 'KOSPI · 012450', market: 'KOSPI', currency: 'KRW' },
  { symbol: '001440.KS', displayCode: '001440', name: '대한전선', subName: 'KOSPI · 001440', market: 'KOSPI', currency: 'KRW' },
  { symbol: '196170.KQ', displayCode: '196170', name: '알테오젠', subName: 'KOSDAQ · 196170', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '133690.KS', displayCode: '133690', name: 'TIGER 미국나스닥100', subName: 'KRX ETF · 133690', market: 'KRX ETF', currency: 'KRW' },
  { symbol: 'NVDA', displayCode: 'NVDA', name: '엔비디아 (NVIDIA)', subName: 'NVIDIA Corporation', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PLTR', displayCode: 'PLTR', name: '팔란티어 (Palantir)', subName: 'Palantir Technologies', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSLA', displayCode: 'TSLA', name: '테슬라 (Tesla)', subName: 'Tesla, Inc.', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SOXL', displayCode: 'SOXL', name: 'SOXL (반도체 3배 레버리지)', subName: 'Direxion Daily Semiconductor Bull 3X', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'KORU', displayCode: 'KORU', name: 'KORU (한국지수 3배 레버리지)', subName: 'Direxion Daily South Korea Bull 3X', market: 'NYSE ARCA', currency: 'USD' }
];

const KR_TO_US_ALIASES = [
  { keys: ['엔비디아', '엔비', 'nvidia'], symbol: 'NVDA', name: '엔비디아 (NVIDIA)' },
  { keys: ['팔란티어', '팔란', 'palantir'], symbol: 'PLTR', name: '팔란티어 (Palantir)' },
  { keys: ['테슬라', '테슬', 'tesla'], symbol: 'TSLA', name: '테슬라 (Tesla)' },
  { keys: ['애플', 'apple'], symbol: 'AAPL', name: '애플 (Apple)' },
  { keys: ['마이크로소프트', '마소', 'microsoft'], symbol: 'MSFT', name: '마이크로소프트 (Microsoft)' },
  { keys: ['아마존', 'amazon'], symbol: 'AMZN', name: '아마존 (Amazon)' },
  { keys: ['구글', '알파벳', 'google', 'alphabet'], symbol: 'GOOGL', name: '알파벳 A (Google)' },
  { keys: ['메타', '페이스북', 'meta'], symbol: 'META', name: '메타 플랫폼스 (Meta)' },
  { keys: ['브로드컴', 'broadcom'], symbol: 'AVGO', name: '브로드컴 (Broadcom)' },
  { keys: ['에이엠디', 'amd'], symbol: 'AMD', name: 'AMD (Advanced Micro Devices)' },
  { keys: ['마이크론', 'micron'], symbol: 'MU', name: '마이크론 테크놀로지 (Micron)' },
  { keys: ['퀄컴', 'qualcomm'], symbol: 'QCOM', name: '퀄컴 (Qualcomm)' },
  { keys: ['인텔', 'intel'], symbol: 'INTC', name: '인텔 (Intel)' },
  { keys: ['티에스엠씨', 'tsmc', '대만반도체'], symbol: 'TSM', name: 'TSMC (Taiwan Semiconductor)' },
  { keys: ['에이에스엠엘', 'asml'], symbol: 'ASML', name: 'ASML 홀딩' },
  { keys: ['암', 'arm'], symbol: 'ARM', name: 'ARM 홀딩스' },
  { keys: ['슈퍼마이크로', '슈마컴', 'smci'], symbol: 'SMCI', name: '슈퍼마이크로컴퓨터 (SMCI)' },
  { keys: ['아이온큐', 'ionq'], symbol: 'IONQ', name: '아이온큐 (IonQ)' },
  { keys: ['리게티', 'rigetti'], symbol: 'RGTI', name: '리게티 컴퓨팅 (Rigetti)' },
  { keys: ['디웨이브', 'qbts'], symbol: 'QBTS', name: '디웨이브 퀀텀 (D-Wave)' },
  { keys: ['오클로', 'oklo'], symbol: 'OKLO', name: '오클로 (Oklo)' },
  { keys: ['뉴스케일', 'smr'], symbol: 'SMR', name: '뉴스케일 파워 (NuScale)' },
  { keys: ['비스트라', 'vst'], symbol: 'VST', name: '비스트라 에너지 (Vistra)' },
  { keys: ['콘스텔레이션', 'ceg'], symbol: 'CEG', name: '콘스텔레이션 에너지' },
  { keys: ['버티브', 'vrt'], symbol: 'VRT', name: '버티브 홀딩스 (Vertiv)' },
  { keys: ['코인베이스', 'coin'], symbol: 'COIN', name: '코인베이스 (Coinbase)' },
  { keys: ['마이크로스트래티지', '스트래티지', 'mstr'], symbol: 'MSTR', name: '스트래티지 (MicroStrategy)' },
  { keys: ['로빈후드', 'hood'], symbol: 'HOOD', name: '로빈후드 (Robinhood)' },
  { keys: ['소파이', 'sofi'], symbol: 'SOFI', name: '소파이 테크놀로지스 (SoFi)' },
  { keys: ['넷플릭스', 'nflx'], symbol: 'NFLX', name: '넷플릭스 (Netflix)' },
  { keys: ['일라이릴리', '릴리', 'lly'], symbol: 'LLY', name: '일라이 릴리 (Eli Lilly)' },
  { keys: ['노보노디스크', 'nvo'], symbol: 'NVO', name: '노보 노디스크 (Novo Nordisk)' },
  { keys: ['코스트코', 'cost'], symbol: 'COST', name: '코스트코 (Costco)' },
  { keys: ['버크셔', 'brk'], symbol: 'BRK-B', name: '버크셔 해서웨이 B' },
  { keys: ['속슬', 'soxl', '반도체3배'], symbol: 'SOXL', name: 'SOXL (Direxion 반도체 3X)' },
  { keys: ['코루', 'koru', '한국3배'], symbol: 'KORU', name: 'KORU (Direxion 한국 3X)' },
  { keys: ['티큐큐큐', 'tqqq', '나스닥3배'], symbol: 'TQQQ', name: 'TQQQ (ProShares 나스닥 3X)' },
  { keys: ['슈드', 'schd'], symbol: 'SCHD', name: 'SCHD (미국 배당 다우존스 ETF)' },
  { keys: ['큐큐큐', 'qqq'], symbol: 'QQQ', name: 'QQQ (Invesco 나스닥100 ETF)' },
  { keys: ['스파이', 'spy'], symbol: 'SPY', name: 'SPY (SPDR S&P500 ETF)' }
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

function searchLocalKRXMaster(rawQ) {
  const qNorm = rawQ.replace(/\s+/g, '').toLowerCase();
  if (!qNorm) return [];

  const exact = [];
  const starts = [];
  const includes = [];

  for (const [code, name, mkt] of KRX_MASTER) {
    const nameNorm = name.replace(/\s+/g, '').toLowerCase();
    const codeNorm = code.toLowerCase();
    const suffix = mkt === 'KQ' ? '.KQ' : '.KS';
    const marketLabel = mkt === 'ETF' ? 'KRX ETF' : (mkt === 'KQ' ? 'KOSDAQ' : 'KOSPI');
    const obj = {
      symbol: `${code}${suffix}`,
      displayCode: code,
      name,
      subName: `${marketLabel} · ${code}`,
      market: marketLabel,
      currency: 'KRW',
      source: 'KRX_MASTER'
    };

    if (nameNorm === qNorm || codeNorm === qNorm) {
      exact.push(obj);
    } else if (nameNorm.startsWith(qNorm) || codeNorm.startsWith(qNorm)) {
      starts.push(obj);
    } else if (nameNorm.includes(qNorm) || codeNorm.includes(qNorm)) {
      includes.push(obj);
    }
  }

  return [...exact, ...starts, ...includes];
}

async function searchNaverKR(query) {
  const url = `https://ac.finance.naver.com/ac?q=${encodeURIComponent(query)}&q_enc=utf-8&st=111&frm=stock&r_format=json&r_enc=utf-8&r_unicode=0&t_koreng=1&r_lt=111`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': 'https://finance.naver.com/' }
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  const rows = (data && Array.isArray(data.items) && Array.isArray(data.items[0])) ? data.items[0] : [];
  const out = [];

  for (const r of rows) {
    if (!Array.isArray(r) || r.length < 2) continue;
    const flat = r.map(cell => Array.isArray(cell) ? String(cell[0] || '').trim() : String(cell || '').trim());
    let code = '';
    let name = '';
    let rawMarket = flat[2] || '';

    if (/^[0-9A-Z]{6}$/.test(flat[0])) {
      code = flat[0];
      name = flat[1];
    } else if (/^[0-9A-Z]{6}$/.test(flat[1])) {
      name = flat[0];
      code = flat[1];
    } else {
      continue;
    }

    const isKosdaq = rawMarket.includes('코스닥');
    const suffix = isKosdaq ? '.KQ' : '.KS';
    const marketLabel = rawMarket || (isKosdaq ? 'KOSDAQ' : 'KOSPI');
    out.push({
      symbol: `${code}${suffix}`,
      displayCode: code,
      name,
      subName: `${marketLabel} · ${code}`,
      market: marketLabel,
      currency: 'KRW',
      source: 'NAVER_KR'
    });
  }
  return out;
}

async function searchYahooGlobal(query) {
  const url = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=15&newsCount=0&enableFuzzyQuery=true&quotesQueryId=tss_match_phrase_query`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': UA, 'Accept': 'application/json' }
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  const quotes = (data && Array.isArray(data.quotes)) ? data.quotes : [];
  return quotes
    .filter(q => q && q.symbol && ['EQUITY', 'ETF', 'INDEX', 'MUTUALFUND'].includes(q.quoteType))
    .map(q => {
      const sym = String(q.symbol).trim();
      const isKR = sym.endsWith('.KS') || sym.endsWith('.KQ');
      const displayCode = isKR ? sym.split('.')[0] : sym;
      const exch = q.exchDisp || q.exchange || (isKR ? (sym.endsWith('.KQ') ? 'KOSDAQ' : 'KOSPI') : 'US');
      return {
        symbol: sym,
        displayCode,
        name: q.shortname || q.longname || sym,
        subName: q.longname || q.shortname || exch,
        market: exch,
        currency: isKR ? 'KRW' : 'USD',
        source: 'YAHOO_GLOBAL'
      };
    });
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawQ = String((req.query && req.query.q) || '').trim();
  if (!rawQ) {
    return res.status(200).json({ ok: true, query: '', results: DEFAULT_WATCHLIST });
  }

  const lowerQ = rawQ.replace(/\s+/g, '').toLowerCase();

  // 1. Instant local KRX All-Stocks & All-ETFs master lookup
  const localKRX = searchLocalKRXMaster(rawQ);

  // 2. Korean-to-US alias matches
  const aliasMatches = KR_TO_US_ALIASES.filter(item =>
    item.keys.some(k => k.includes(lowerQ) || lowerQ.includes(k)) ||
    item.symbol.toLowerCase() === lowerQ
  );

  const isASCII = /^[A-Za-z0-9.\-\s]+$/.test(rawQ);
  const yahooQueries = [];
  if (isASCII) yahooQueries.push(rawQ);
  for (const a of aliasMatches.slice(0, 3)) {
    if (!yahooQueries.includes(a.symbol)) yahooQueries.push(a.symbol);
  }

  try {
    const tasks = [
      localKRX.length >= 8 ? Promise.resolve([]) : searchNaverKR(rawQ),
      ...yahooQueries.map(yq => searchYahooGlobal(yq))
    ];
    const settled = await Promise.allSettled(tasks);

    const naverResults = settled[0].status === 'fulfilled' ? settled[0].value : [];
    const yahooResults = [];
    for (let i = 1; i < settled.length; i++) {
      if (settled[i].status === 'fulfilled') {
        yahooResults.push(...settled[i].value);
      }
    }

    const seenKeys = new Set();
    const merged = [];

    const pushUnique = (item) => {
      const key = item.displayCode || item.symbol;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        merged.push(item);
      }
    };

    for (const alias of aliasMatches) {
      const yMatch = yahooResults.find(y => y.symbol === alias.symbol);
      pushUnique({
        symbol: alias.symbol,
        displayCode: alias.symbol,
        name: alias.name,
        subName: yMatch ? yMatch.subName : 'US Market',
        market: yMatch ? yMatch.market : 'US',
        currency: 'USD',
        source: 'ALIAS_LIVE'
      });
    }

    for (const item of localKRX) {
      pushUnique(item);
    }

    for (const item of naverResults) {
      pushUnique(item);
    }

    for (const item of yahooResults) {
      pushUnique(item);
    }

    if (merged.length === 0) {
      if (/^\d{6}$/.test(rawQ)) {
        pushUnique({
          symbol: `${rawQ}.KS`,
          displayCode: rawQ,
          name: `한국종목 (${rawQ})`,
          subName: '직접 종목코드 조회',
          market: 'KRX',
          currency: 'KRW',
          source: 'DIRECT_CODE'
        });
      } else if (/^[A-Za-z.\-]{1,10}$/.test(rawQ)) {
        const up = rawQ.toUpperCase();
        pushUnique({
          symbol: up,
          displayCode: up,
          name: up,
          subName: '미국/글로벌 티커 직접 조회',
          market: 'US',
          currency: 'USD',
          source: 'DIRECT_TICKER'
        });
      }
    }

    return res.status(200).json({
      ok: true,
      query: rawQ,
      count: merged.length,
      results: merged.slice(0, 30)
    });
  } catch (err) {
    return res.status(200).json({
      ok: true,
      query: rawQ,
      count: localKRX.length,
      results: localKRX.slice(0, 30)
    });
  }
};
