// Vercel Serverless Function: /api/search
// 한·미 전 종목 실시간 자동완성 검색 (네이버 금융 전종목 AC + Yahoo Finance 글로벌 검색 + 한국어 미국주식 별칭)

const DEFAULT_WATCHLIST = [
  { symbol: '005930.KS', displayCode: '005930', name: '삼성전자', subName: 'Samsung Electronics', market: 'KOSPI', currency: 'KRW' },
  { symbol: '000660.KS', displayCode: '000660', name: 'SK하이닉스', subName: 'SK hynix', market: 'KOSPI', currency: 'KRW' },
  { symbol: '005680.KS', displayCode: '005680', name: '삼영전자', subName: 'Samyoung Electronics', market: 'KOSPI', currency: 'KRW' },
  { symbol: '012450.KS', displayCode: '012450', name: '한화에어로스페이스', subName: 'Hanwha Aerospace', market: 'KOSPI', currency: 'KRW' },
  { symbol: '001440.KS', displayCode: '001440', name: '대한전선', subName: 'Taihan Cable & Solution', market: 'KOSPI', currency: 'KRW' },
  { symbol: '064350.KS', displayCode: '064350', name: '현대로템', subName: 'Hyundai Rotem', market: 'KOSPI', currency: 'KRW' },
  { symbol: '319400.KQ', displayCode: '319400', name: '현대무벡스', subName: 'Hyundai Movex', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '086520.KQ', displayCode: '086520', name: '에코프로', subName: 'Ecopro', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '247540.KQ', displayCode: '247540', name: '에코프로비엠', subName: 'Ecopro BM', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: 'NVDA', displayCode: 'NVDA', name: '엔비디아 (NVIDIA)', subName: 'NVIDIA Corporation', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PLTR', displayCode: 'PLTR', name: '팔란티어 (Palantir)', subName: 'Palantir Technologies', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSLA', displayCode: 'TSLA', name: '테슬라 (Tesla)', subName: 'Tesla, Inc.', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SOXL', displayCode: 'SOXL', name: 'SOXL (반도체 3배 레버리지)', subName: 'Direxion Daily Semiconductor Bull 3X', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'KORU', displayCode: 'KORU', name: 'KORU (한국지수 3배 레버리지)', subName: 'Direxion Daily South Korea Bull 3X', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: '133690.KS', displayCode: '133690', name: 'TIGER 미국나스닥100', subName: '미래에셋 TIGER ETF', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '441640.KS', displayCode: '441640', name: 'KODEX 미국배당커버드콜액티브', subName: '삼성 KODEX ETF', market: 'KRX ETF', currency: 'KRW' }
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

async function searchNaverKR(query) {
  const url = `https://ac.finance.naver.com/ac?q=${encodeURIComponent(query)}&q_enc=utf-8&st=111&frm=stock&r_format=json&r_enc=utf-8&r_unicode=0&t_koreng=1&r_lt=111`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': 'https://finance.naver.com/' }
  });
  if (!resp.ok) return [];
  const data = await resp.json();
  const rows = (data && Array.isArray(data.items) && Array.isArray(data.items[0])) ? data.items[0] : [];
  return rows
    .filter(r => Array.isArray(r) && r.length >= 2 && /^[0-9A-Z]{6}$/.test(String(r[0]).trim()))
    .map(r => {
      const code = String(r[0]).trim();
      const name = String(r[1]).trim();
      const rawMarket = String(r[2] || '').trim();
      const isKosdaq = rawMarket.includes('코스닥');
      const suffix = isKosdaq ? '.KQ' : '.KS';
      const marketLabel = rawMarket || (isKosdaq ? 'KOSDAQ' : 'KOSPI');
      return {
        symbol: `${code}${suffix}`,
        displayCode: code,
        name,
        subName: `${marketLabel} · ${code}`,
        market: marketLabel,
        currency: 'KRW',
        source: 'NAVER_KR'
      };
    });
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

  const lowerQ = rawQ.toLowerCase();
  const aliasMatches = KR_TO_US_ALIASES.filter(item =>
    item.keys.some(k => k.includes(lowerQ) || lowerQ.includes(k)) ||
    item.symbol.toLowerCase() === lowerQ
  );

  // If user typed Korean name of a US stock (e.g. "팔란티어"), also query Yahoo with its US ticker
  const yahooQueries = [rawQ];
  for (const a of aliasMatches.slice(0, 3)) {
    if (!yahooQueries.includes(a.symbol)) yahooQueries.push(a.symbol);
  }

  try {
    const tasks = [
      searchNaverKR(rawQ),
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

    const seen = new Set();
    const merged = [];

    // 1. Prioritize exact Korean-US alias matches at top if Korean query matched US stock
    for (const alias of aliasMatches) {
      if (!seen.has(alias.symbol)) {
        seen.add(alias.symbol);
        const yMatch = yahooResults.find(y => y.symbol === alias.symbol);
        merged.push({
          symbol: alias.symbol,
          displayCode: alias.symbol,
          name: alias.name,
          subName: yMatch ? yMatch.subName : 'US Market',
          market: yMatch ? yMatch.market : 'US',
          currency: 'USD',
          source: 'ALIAS_LIVE'
        });
      }
    }

    // 2. Korean all-stocks from Naver AC
    for (const item of naverResults) {
      if (!seen.has(item.symbol)) {
        seen.add(item.symbol);
        merged.push(item);
      }
    }

    // 3. Global/US all-stocks from Yahoo Search
    for (const item of yahooResults) {
      if (!seen.has(item.symbol)) {
        seen.add(item.symbol);
        merged.push(item);
      }
    }

    // 4. Direct fallback if user entered a 6-digit KR code or valid US ticker not yet returned
    if (merged.length === 0) {
      if (/^\d{6}$/.test(rawQ)) {
        merged.push({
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
        merged.push({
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
      results: merged.slice(0, 25)
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Search failed',
      results: []
    });
  }
};
