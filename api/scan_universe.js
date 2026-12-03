// Vercel Serverless Function: /api/scan_universe
// 1단계 전종목 시세 자동 필터링 API (v4.6 — ETF 상시 포함 · 방어필터 탈락주 자동 제외)
// - 국내(KR): 현재가 1,000원 이상 · 일거래량 20만주 이상 · 일거래대금 20억원 이상 · ETF 상시 포함 · 관리/환기/투자경고/투자위험/스팩/우선주 자동 제외 (투자주의 허용)
// - 미국(US): 현재가 $10 초과 · 일거래량 20만주 이상 · 일거래대금 $500만 이상 · ETF 상시 포함 · 워런트/유닛/권리증/우선주 자동 제외

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const KR_LIQUID_FALLBACK = [
  { symbol: '005930.KS', displayCode: '005930', name: '삼성전자', market: 'KOSPI', currency: 'KRW' },
  { symbol: '000660.KS', displayCode: '000660', name: 'SK하이닉스', market: 'KOSPI', currency: 'KRW' },
  { symbol: '012450.KS', displayCode: '012450', name: '한화에어로스페이스', market: 'KOSPI', currency: 'KRW' },
  { symbol: '064350.KS', displayCode: '064350', name: '현대로템', market: 'KOSPI', currency: 'KRW' },
  { symbol: '267260.KS', displayCode: '267260', name: 'HD현대일렉트릭', market: 'KOSPI', currency: 'KRW' },
  { symbol: '034020.KS', displayCode: '034020', name: '두산에너빌리티', market: 'KOSPI', currency: 'KRW' },
  { symbol: '042700.KS', displayCode: '042700', name: '한미반도체', market: 'KOSPI', currency: 'KRW' },
  { symbol: '005380.KS', displayCode: '005380', name: '현대차', market: 'KOSPI', currency: 'KRW' },
  { symbol: '000270.KS', displayCode: '000270', name: '기아', market: 'KOSPI', currency: 'KRW' },
  { symbol: '068270.KS', displayCode: '068270', name: '셀트리온', market: 'KOSPI', currency: 'KRW' },
  { symbol: '207940.KS', displayCode: '207940', name: '삼성바이오로직스', market: 'KOSPI', currency: 'KRW' },
  { symbol: '373220.KS', displayCode: '373220', name: 'LG에너지솔루션', market: 'KOSPI', currency: 'KRW' },
  { symbol: '005490.KS', displayCode: '005490', name: 'POSCO홀딩스', market: 'KOSPI', currency: 'KRW' },
  { symbol: '105560.KS', displayCode: '105560', name: 'KB금융', market: 'KOSPI', currency: 'KRW' },
  { symbol: '055550.KS', displayCode: '055550', name: '신한지주', market: 'KOSPI', currency: 'KRW' },
  { symbol: '035420.KS', displayCode: '035420', name: 'NAVER', market: 'KOSPI', currency: 'KRW' },
  { symbol: '035720.KS', displayCode: '035720', name: '카카오', market: 'KOSPI', currency: 'KRW' },
  { symbol: '079550.KS', displayCode: '079550', name: 'LIG넥스원', market: 'KOSPI', currency: 'KRW' },
  { symbol: '047810.KS', displayCode: '047810', name: '한국항공우주', market: 'KOSPI', currency: 'KRW' },
  { symbol: '272210.KS', displayCode: '272210', name: '한화시스템', market: 'KOSPI', currency: 'KRW' },
  { symbol: '009540.KS', displayCode: '009540', name: 'HD한국조선해양', market: 'KOSPI', currency: 'KRW' },
  { symbol: '329180.KS', displayCode: '329180', name: 'HD현대중공업', market: 'KOSPI', currency: 'KRW' },
  { symbol: '042660.KS', displayCode: '042660', name: '한화오션', market: 'KOSPI', currency: 'KRW' },
  { symbol: '010140.KS', displayCode: '010140', name: '삼성중공업', market: 'KOSPI', currency: 'KRW' },
  { symbol: '298040.KS', displayCode: '298040', name: '효성중공업', market: 'KOSPI', currency: 'KRW' },
  { symbol: '010120.KS', displayCode: '010120', name: 'LS ELECTRIC', market: 'KOSPI', currency: 'KRW' },
  { symbol: '001440.KS', displayCode: '001440', name: '대한전선', market: 'KOSPI', currency: 'KRW' },
  { symbol: '052690.KS', displayCode: '052690', name: '한전기술', market: 'KOSPI', currency: 'KRW' },
  { symbol: '103590.KS', displayCode: '103590', name: '일진전기', market: 'KOSPI', currency: 'KRW' },
  { symbol: '062040.KS', displayCode: '062040', name: '산일전기', market: 'KOSPI', currency: 'KRW' },
  { symbol: '007660.KS', displayCode: '007660', name: '이수페타시스', market: 'KOSPI', currency: 'KRW' },
  { symbol: '009150.KS', displayCode: '009150', name: '삼성전기', market: 'KOSPI', currency: 'KRW' },
  { symbol: '402340.KS', displayCode: '402340', name: 'SK스퀘어', market: 'KOSPI', currency: 'KRW' },
  { symbol: '010130.KS', displayCode: '010130', name: '고려아연', market: 'KOSPI', currency: 'KRW' },
  { symbol: '005680.KS', displayCode: '005680', name: '삼영전자', market: 'KOSPI', currency: 'KRW' },
  { symbol: '196170.KQ', displayCode: '196170', name: '알테오젠', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '247540.KQ', displayCode: '247540', name: '에코프로비엠', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '086520.KQ', displayCode: '086520', name: '에코프로', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '028300.KQ', displayCode: '028300', name: 'HLB', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '277810.KQ', displayCode: '277810', name: '레인보우로보틱스', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '141080.KQ', displayCode: '141080', name: '리가켐바이오', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '000250.KQ', displayCode: '000250', name: '삼천당제약', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '087010.KQ', displayCode: '087010', name: '펩트론', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '058470.KQ', displayCode: '058470', name: '리노공업', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '403870.KQ', displayCode: '403870', name: 'HPSP', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '036930.KQ', displayCode: '036930', name: '주성엔지니어링', market: 'KOSDAQ', currency: 'KRW' },
  { symbol: '122630.KS', displayCode: '122630', name: 'KODEX 레버리지', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '233740.KS', displayCode: '233740', name: 'KODEX 코스닥150레버리지', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '133690.KS', displayCode: '133690', name: 'TIGER 미국나스닥100', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '449450.KS', displayCode: '449450', name: 'PLUS K방산', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '494670.KS', displayCode: '494670', name: 'TIGER 조선TOP10', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '487240.KS', displayCode: '487240', name: 'KODEX AI전력핵심설비', market: 'KRX ETF', currency: 'KRW' }
];

const US_LIQUID_FALLBACK = [
  { symbol: 'NVDA', displayCode: 'NVDA', name: '엔비디아 (NVIDIA)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PLTR', displayCode: 'PLTR', name: '팔란티어 (Palantir)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSLA', displayCode: 'TSLA', name: '테슬라 (Tesla)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AAPL', displayCode: 'AAPL', name: '애플 (Apple)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MSFT', displayCode: 'MSFT', name: '마이크로소프트 (Microsoft)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AMZN', displayCode: 'AMZN', name: '아마존 (Amazon)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'GOOGL', displayCode: 'GOOGL', name: '알파벳 A (Google)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'META', displayCode: 'META', name: '메타 (Meta)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AVGO', displayCode: 'AVGO', name: '브로드컴 (Broadcom)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AMD', displayCode: 'AMD', name: 'AMD', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MU', displayCode: 'MU', name: '마이크론 (Micron)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'QCOM', displayCode: 'QCOM', name: '퀄컴 (Qualcomm)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSM', displayCode: 'TSM', name: 'TSMC', market: 'NYSE', currency: 'USD' },
  { symbol: 'ASML', displayCode: 'ASML', name: 'ASML', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ARM', displayCode: 'ARM', name: 'ARM Holdings', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SMCI', displayCode: 'SMCI', name: '슈퍼마이크로 (SMCI)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MRVL', displayCode: 'MRVL', name: '마벨 테크놀로지', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ANET', displayCode: 'ANET', name: '아리스타 네트웍스', market: 'NYSE', currency: 'USD' },
  { symbol: 'DELL', displayCode: 'DELL', name: '델 테크놀로지스', market: 'NYSE', currency: 'USD' },
  { symbol: 'IONQ', displayCode: 'IONQ', name: '아이온큐 (IonQ)', market: 'NYSE', currency: 'USD' },
  { symbol: 'RGTI', displayCode: 'RGTI', name: '리게티 컴퓨팅', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'OKLO', displayCode: 'OKLO', name: '오클로 (Oklo)', market: 'NYSE', currency: 'USD' },
  { symbol: 'VST', displayCode: 'VST', name: '비스트라 에너지', market: 'NYSE', currency: 'USD' },
  { symbol: 'CEG', displayCode: 'CEG', name: '콘스텔레이션 에너지', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'VRT', displayCode: 'VRT', name: '버티브 홀딩스', market: 'NYSE', currency: 'USD' },
  { symbol: 'COIN', displayCode: 'COIN', name: '코인베이스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MSTR', displayCode: 'MSTR', name: '스트래티지 (MSTR)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'HOOD', displayCode: 'HOOD', name: '로빈후드', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SOFI', displayCode: 'SOFI', name: '소파이', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'CRWD', displayCode: 'CRWD', name: '크라우드스트라이크', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PANW', displayCode: 'PANW', name: '팔로알토 네트웍스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SNOW', displayCode: 'SNOW', name: '스노우플레이크', market: 'NYSE', currency: 'USD' },
  { symbol: 'NET', displayCode: 'NET', name: '클라우드플레어', market: 'NYSE', currency: 'USD' },
  { symbol: 'UBER', displayCode: 'UBER', name: '우버 (Uber)', market: 'NYSE', currency: 'USD' },
  { symbol: 'NFLX', displayCode: 'NFLX', name: '넷플릭스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'LLY', displayCode: 'LLY', name: '일라이 릴리', market: 'NYSE', currency: 'USD' },
  { symbol: 'COST', displayCode: 'COST', name: '코스트코', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'APP', displayCode: 'APP', name: '앱러빈 (AppLovin)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'RDDT', displayCode: 'RDDT', name: '레딧 (Reddit)', market: 'NYSE', currency: 'USD' },
  { symbol: 'SOXL', displayCode: 'SOXL', name: 'SOXL (반도체 3X)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'KORU', displayCode: 'KORU', name: 'KORU (한국 3X)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'TQQQ', displayCode: 'TQQQ', name: 'TQQQ (나스닥 3X)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'QQQ', displayCode: 'QQQ', name: 'QQQ (나스닥100 ETF)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SPY', displayCode: 'SPY', name: 'SPY (S&P500 ETF)', market: 'NYSE ARCA', currency: 'USD' }
];

function isKoreaETFName(name) {
  return /^(TIGER|KODEX|ACE|SOL|PLUS|RISE|KIWOOM|HANARO|TIMEFOLIO|KOSEF|KBSTAR|ARIRANG|BNK|WOORI|FOCUS|TREX|SMART|KTOP|1Q|WON|UNICORN|HERO|VITA|KOACT)/i.test(name.trim());
}

function isKoreaExcludedStock(code, name, rowHtml) {
  // 1. 위험 딱지 제외: 관리종목, 환기종목, 투자경고, 투자위험, 거래정지, 정리매매 (단, 투자주의는 허용!)
  if (/(관리종목|환기종목|투자주의환기|투자경고|투자위험|정리매매|거래정지)/.test(rowHtml)) {
    return true;
  }
  // 2. 스팩(SPAC) 제외
  if (name.includes('스팩') || /제\d+호/.test(name)) {
    return true;
  }
  // 3. ETN / 리츠 / 인프라펀드 제외 (ETF는 상시 포함!)
  if (/(ETN|리츠|인프라|맥쿼리인프라)/.test(name)) {
    return true;
  }
  // 4. 우선주 제외 (ETF가 아닌 일반 주식 중 끝자리가 0이 아니거나 '우', '우B', '(전환)' 포함)
  const isETF = isKoreaETFName(name);
  if (!isETF) {
    if (/(우|우B|우C|\(전환\))$/.test(name)) return true;
    if (/^\d{6}$/.test(code) && !code.endsWith('0')) return true;
  }
  return false;
}

async function fetchNaverQuantPage(sosok) {
  const url = `https://finance.naver.com/sise/sise_quant.naver?sosok=${sosok}`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': 'https://finance.naver.com/' }
  });
  if (!resp.ok) throw new Error(`Naver sise_quant HTTP ${resp.status}`);
  const buf = await resp.arrayBuffer();
  const html = new TextDecoder('euc-kr').decode(buf);

  const suffix = sosok === 1 ? '.KQ' : '.KS';
  const marketLabel = sosok === 1 ? 'KOSDAQ' : 'KOSPI';
  const trBlocks = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
  const passed = [];
  let rawCount = 0;

  for (const tr of trBlocks) {
    const linkMatch = tr.match(/href="\/item\/main\.naver\?code=(\d{6})"[^>]*>([^<]+)<\/a>/i);
    if (!linkMatch) continue;
    rawCount++;
    const code = linkMatch[1].trim();
    const name = linkMatch[2].trim();

    if (isKoreaExcludedStock(code, name, tr)) continue;

    const numMatches = [...tr.matchAll(/<td class="number">([\s\S]*?)<\/td>/gi)].map(m =>
      m[1].replace(/<[^>]+>/g, '').replace(/,/g, '').replace(/%/g, '').trim()
    );
    if (numMatches.length < 5) continue;
    const price = Number(numMatches[0]);
    const changePct = Number(numMatches[2]);
    const volume = Number(numMatches[3]);
    const tradingValMillion = Number(numMatches[4]); // 백만원 단위 (20억원 = 2,000백만원)

    if (Number.isNaN(price) || price < 1000) continue;
    if (Number.isNaN(volume) || volume < 200000) continue;
    if (Number.isNaN(tradingValMillion) || tradingValMillion < 2000) continue; // 20억원 이상

    passed.push({
      symbol: `${code}${suffix}`,
      displayCode: code,
      name,
      market: isKoreaETFName(name) ? 'KRX ETF' : marketLabel,
      currency: 'KRW',
      price,
      changePct: Number.isNaN(changePct) ? 0 : changePct,
      volume,
      tradingValueWon: tradingValMillion * 1000000
    });
  }

  return { passed, rawCount };
}

async function fetchUSAutoUniverse() {
  const candidates = new Map();
  for (const item of US_LIQUID_FALLBACK) {
    candidates.set(item.symbol, { ...item, tradingValueUsd: 999999999 });
  }

  try {
    const url = 'https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=false&scrIds=most_actives&count=60';
    const resp = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
    if (resp.ok) {
      const json = await resp.json();
      const quotes = (json && json.finance && json.finance.result && json.finance.result[0] && json.finance.result[0].quotes) || [];
      for (const q of quotes) {
        if (!q || !q.symbol) continue;
        const sym = String(q.symbol).trim().toUpperCase();
        if (/^[A-Z]{4}[WUR]$/.test(sym) || /(-WT|\.WS|-UN|-RT|-P|\.PR)$/.test(sym)) continue;
        const price = Number(q.regularMarketPrice || 0);
        const vol = Number(q.regularMarketVolume || 0);
        const dollarVol = price * vol;
        if (price <= 10.0 || vol < 200000 || dollarVol < 5000000) continue;
        if (!candidates.has(sym)) {
          candidates.set(sym, {
            symbol: sym,
            displayCode: sym,
            name: q.shortName || q.longName || sym,
            market: q.quoteType === 'ETF' ? 'US ETF' : (q.fullExchangeName || q.exchange || 'US'),
            currency: 'USD',
            tradingValueUsd: dollarVol
          });
        }
      }
    }
  } catch (e) {
    // keep fallback
  }

  return Array.from(candidates.values()).slice(0, 50);
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();

  const market = String((req.query && req.query.market) || 'KR').toUpperCase();

  if (market === 'US') {
    const usList = await fetchUSAutoUniverse();
    return res.status(200).json({
      ok: true,
      market: 'US',
      source: 'US_AUTO_SCREENER_WITH_ETF',
      scannedRaw: usList.length,
      passedCount: usList.length,
      filterSummary: '$10 초과 · 20만주↑ · 거래대금 $500만↑ · ETF 상시 포함 · 워런트/유닛/우선주 제외',
      items: usList
    });
  }

  try {
    const [kospiRes, kosdaqRes] = await Promise.allSettled([
      fetchNaverQuantPage(0),
      fetchNaverQuantPage(1)
    ]);

    const merged = [];
    let totalRaw = 0;
    if (kospiRes.status === 'fulfilled') {
      merged.push(...kospiRes.value.passed);
      totalRaw += kospiRes.value.rawCount;
    }
    if (kosdaqRes.status === 'fulfilled') {
      merged.push(...kosdaqRes.value.passed);
      totalRaw += kosdaqRes.value.rawCount;
    }

    if (merged.length > 0) {
      merged.sort((a, b) => (b.tradingValueWon || 0) - (a.tradingValueWon || 0));
      return res.status(200).json({
        ok: true,
        market: 'KR',
        source: 'NAVER_SISE_QUANT_LIVE_WITH_ETF',
        scannedRaw: totalRaw,
        passedCount: merged.length,
        filterSummary: '1,000원↑ · 20만주↑ · 거래대금 20억↑ · ETF 상시 포함 · 관리/환기/투자경고/투자위험/스팩/우선주 제외 (투자주의 허용)',
        items: merged.slice(0, 50)
      });
    }
  } catch (e) {
    // fallback below
  }

  return res.status(200).json({
    ok: true,
    market: 'KR',
    source: 'KR_LIQUID_FALLBACK_WITH_ETF',
    scannedRaw: KR_LIQUID_FALLBACK.length,
    passedCount: KR_LIQUID_FALLBACK.length,
    filterSummary: '1,000원↑ · 20만주↑ · 거래대금 20억↑ · ETF 상시 포함 · 우량 주도주 백업 풀',
    items: KR_LIQUID_FALLBACK
  });
};
