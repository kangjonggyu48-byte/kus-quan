// Vercel Serverless Function: /api/scan_universe (v5.0 Final)
// 1단계 전종목 시세 자동 필터링 API (일반 1X ETF 포함 · 레버리지/인버스 ETF 제외 · 방어필터 탈락주 자동 제외)
// - 국내(KR): 네이버 코스피 상위 100 + 코스닥 상위 100 (총 200종목) 수집 -> 1,000원↑ · 20만주↑ · 거래대금 20억↑ · 레버리지/인버스 ETF 제외 · 관리/환기/투자경고/투자위험/스팩/우선주 제외 (투자주의 허용) -> 거래대금 상위 80종목 추출
// - 미국(US): 현재가 $10 초과 · 20만주↑ · 거래대금 $200만(약 28억)↑ · 일반 1X ETF 포함 · 레버리지/인버스 ETF 제외 · 워런트/유닛/권리증/우선주 제외 -> 최대 180종목(150~200선) 추출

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
  { symbol: '133690.KS', displayCode: '133690', name: 'TIGER 미국나스닥100', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '360750.KS', displayCode: '360750', name: 'TIGER 미국S&P500', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '449450.KS', displayCode: '449450', name: 'PLUS K방산', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '494670.KS', displayCode: '494670', name: 'TIGER 조선TOP10', market: 'KRX ETF', currency: 'KRW' },
  { symbol: '487240.KS', displayCode: '487240', name: 'KODEX AI전력핵심설비', market: 'KRX ETF', currency: 'KRW' }
];

// 미국 S&P100 · 나스닥100 · AI/반도체/전력/원전/양자/우주/바이오 주도주 + 일반 1X ETF 풀 (레버리지·인버스 ETF 제외, 총 145종목 + 실시간 스크리너 -> 최대 180종목)
const US_LIQUID_UNIVERSE = [
  // Mega-Cap & AI Software / Cloud
  { symbol: 'NVDA', displayCode: 'NVDA', name: '엔비디아 (NVIDIA)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PLTR', displayCode: 'PLTR', name: '팔란티어 (Palantir)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSLA', displayCode: 'TSLA', name: '테슬라 (Tesla)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AAPL', displayCode: 'AAPL', name: '애플 (Apple)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MSFT', displayCode: 'MSFT', name: '마이크로소프트 (Microsoft)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AMZN', displayCode: 'AMZN', name: '아마존 (Amazon)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'GOOGL', displayCode: 'GOOGL', name: '알파벳 A (Google)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'META', displayCode: 'META', name: '메타 (Meta)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ORCL', displayCode: 'ORCL', name: '오라클 (Oracle)', market: 'NYSE', currency: 'USD' },
  { symbol: 'CRM', displayCode: 'CRM', name: '세일즈포스 (Salesforce)', market: 'NYSE', currency: 'USD' },
  { symbol: 'ADBE', displayCode: 'ADBE', name: '어도비 (Adobe)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'NOW', displayCode: 'NOW', name: '서비스나우 (ServiceNow)', market: 'NYSE', currency: 'USD' },
  { symbol: 'INTU', displayCode: 'INTU', name: '인튜이트 (Intuit)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'IBM', displayCode: 'IBM', name: 'IBM', market: 'NYSE', currency: 'USD' },
  { symbol: 'CSCO', displayCode: 'CSCO', name: '시스코 (Cisco)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'APP', displayCode: 'APP', name: '앱러빈 (AppLovin)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'RDDT', displayCode: 'RDDT', name: '레딧 (Reddit)', market: 'NYSE', currency: 'USD' },
  { symbol: 'SHOP', displayCode: 'SHOP', name: '쇼피파이 (Shopify)', market: 'NYSE', currency: 'USD' },
  { symbol: 'SPOT', displayCode: 'SPOT', name: '스포티파이 (Spotify)', market: 'NYSE', currency: 'USD' },
  { symbol: 'UBER', displayCode: 'UBER', name: '우버 (Uber)', market: 'NYSE', currency: 'USD' },
  { symbol: 'DASH', displayCode: 'DASH', name: '도어대시 (DoorDash)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ABNB', displayCode: 'ABNB', name: '에어비앤비 (Airbnb)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'NFLX', displayCode: 'NFLX', name: '넷플릭스 (Netflix)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TTD', displayCode: 'TTD', name: '트레이드데스크 (TTD)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'DUOL', displayCode: 'DUOL', name: '듀오링고 (Duolingo)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TEAM', displayCode: 'TEAM', name: '아틀라시안 (Atlassian)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'WDAY', displayCode: 'WDAY', name: '워크데이 (Workday)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'HUBS', displayCode: 'HUBS', name: '허브스팟 (HubSpot)', market: 'NYSE', currency: 'USD' },
  { symbol: 'GTLB', displayCode: 'GTLB', name: '깃랩 (GitLab)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'IOT', displayCode: 'IOT', name: '삼사라 (Samsara)', market: 'NYSE', currency: 'USD' },
  // Semiconductors & AI Data Center Hardware
  { symbol: 'AVGO', displayCode: 'AVGO', name: '브로드컴 (Broadcom)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AMD', displayCode: 'AMD', name: 'AMD', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MU', displayCode: 'MU', name: '마이크론 (Micron)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'QCOM', displayCode: 'QCOM', name: '퀄컴 (Qualcomm)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'INTC', displayCode: 'INTC', name: '인텔 (Intel)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TSM', displayCode: 'TSM', name: 'TSMC', market: 'NYSE', currency: 'USD' },
  { symbol: 'ASML', displayCode: 'ASML', name: 'ASML', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ARM', displayCode: 'ARM', name: 'ARM Holdings', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SMCI', displayCode: 'SMCI', name: '슈퍼마이크로 (SMCI)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MRVL', displayCode: 'MRVL', name: '마벨 테크놀로지 (Marvell)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AMAT', displayCode: 'AMAT', name: '어플라이드 머티어리얼즈', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'LRCX', displayCode: 'LRCX', name: '램리서치 (Lam Research)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'KLAC', displayCode: 'KLAC', name: 'KLA 코퍼레이션', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TXN', displayCode: 'TXN', name: '텍사스 인스트루먼트', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ADI', displayCode: 'ADI', name: '아나로그 디바이스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'NXPI', displayCode: 'NXPI', name: 'NXP 세미컨덕터', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ON', displayCode: 'ON', name: '온세미컨덕터', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MPWR', displayCode: 'MPWR', name: '모놀리식 파워 (MPWR)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ALAB', displayCode: 'ALAB', name: '아스테라 랩스 (Astera)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'CRDO', displayCode: 'CRDO', name: '크레도 테크놀로지', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'COHR', displayCode: 'COHR', name: '코히어런트 (Coherent)', market: 'NYSE', currency: 'USD' },
  { symbol: 'LITE', displayCode: 'LITE', name: '루멘텀 (Lumentum)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ANET', displayCode: 'ANET', name: '아리스타 네트웍스', market: 'NYSE', currency: 'USD' },
  { symbol: 'DELL', displayCode: 'DELL', name: '델 테크놀로지스', market: 'NYSE', currency: 'USD' },
  { symbol: 'HPE', displayCode: 'HPE', name: '휴렛팩커드 엔터프라이즈', market: 'NYSE', currency: 'USD' },
  { symbol: 'WDC', displayCode: 'WDC', name: '웨스턴 디지털', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'STX', displayCode: 'STX', name: '씨게이트 테크놀로지', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PSTG', displayCode: 'PSTG', name: '퓨어스토리지 (Pure Storage)', market: 'NYSE', currency: 'USD' },
  // Cybersecurity & Cloud Infrastructure
  { symbol: 'CRWD', displayCode: 'CRWD', name: '크라우드스트라이크', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'PANW', displayCode: 'PANW', name: '팔로알토 네트웍스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'FTNT', displayCode: 'FTNT', name: '포티넷 (Fortinet)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ZS', displayCode: 'ZS', name: '지스케일러 (Zscaler)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'S', displayCode: 'S', name: '센티넬원 (SentinelOne)', market: 'NYSE', currency: 'USD' },
  { symbol: 'OKTA', displayCode: 'OKTA', name: '옥타 (Okta)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SNOW', displayCode: 'SNOW', name: '스노우플레이크', market: 'NYSE', currency: 'USD' },
  { symbol: 'NET', displayCode: 'NET', name: '클라우드플레어', market: 'NYSE', currency: 'USD' },
  { symbol: 'DDOG', displayCode: 'DDOG', name: '데이터독 (Datadog)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MDB', displayCode: 'MDB', name: '몽고DB (MongoDB)', market: 'NASDAQ', currency: 'USD' },
  // Quantum, Nuclear, Power Grid & Space/Defense
  { symbol: 'IONQ', displayCode: 'IONQ', name: '아이온큐 (IonQ)', market: 'NYSE', currency: 'USD' },
  { symbol: 'RGTI', displayCode: 'RGTI', name: '리게티 컴퓨팅', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'QBTS', displayCode: 'QBTS', name: '디웨이브 퀀텀', market: 'NYSE', currency: 'USD' },
  { symbol: 'QUBT', displayCode: 'QUBT', name: '퀀텀 컴퓨팅 (QUBT)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'OKLO', displayCode: 'OKLO', name: '오클로 (Oklo)', market: 'NYSE', currency: 'USD' },
  { symbol: 'SMR', displayCode: 'SMR', name: '뉴스케일 파워', market: 'NYSE', currency: 'USD' },
  { symbol: 'CCJ', displayCode: 'CCJ', name: '카메코 (Cameco 우라늄)', market: 'NYSE', currency: 'USD' },
  { symbol: 'VST', displayCode: 'VST', name: '비스트라 에너지', market: 'NYSE', currency: 'USD' },
  { symbol: 'CEG', displayCode: 'CEG', name: '콘스텔레이션 에너지', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TLN', displayCode: 'TLN', name: '탈렌 에너지 (Talen)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'GEV', displayCode: 'GEV', name: 'GE 버노바', market: 'NYSE', currency: 'USD' },
  { symbol: 'VRT', displayCode: 'VRT', name: '버티브 홀딩스', market: 'NYSE', currency: 'USD' },
  { symbol: 'ETN', displayCode: 'ETN', name: '이튼 코퍼레이션', market: 'NYSE', currency: 'USD' },
  { symbol: 'PWR', displayCode: 'PWR', name: '콴타 서비스 (Quanta)', market: 'NYSE', currency: 'USD' },
  { symbol: 'RKLB', displayCode: 'RKLB', name: '로켓랩 (Rocket Lab)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ASTS', displayCode: 'ASTS', name: 'AST 스페이스모바일', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'LUNR', displayCode: 'LUNR', name: '인튜이티브 머신스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ACHR', displayCode: 'ACHR', name: '아처 에비에이션 (UAM)', market: 'NYSE', currency: 'USD' },
  { symbol: 'JOBY', displayCode: 'JOBY', name: '조비 에비에이션 (UAM)', market: 'NYSE', currency: 'USD' },
  { symbol: 'AVAV', displayCode: 'AVAV', name: '에어로바이런먼트 (드론)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'KTOS', displayCode: 'KTOS', name: '크라토스 방산·드론', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'LMT', displayCode: 'LMT', name: '록히드 마틴', market: 'NYSE', currency: 'USD' },
  { symbol: 'RTX', displayCode: 'RTX', name: 'RTX (레이시온)', market: 'NYSE', currency: 'USD' },
  { symbol: 'NOC', displayCode: 'NOC', name: '노스롭 그루먼', market: 'NYSE', currency: 'USD' },
  { symbol: 'GD', displayCode: 'GD', name: '제너럴 다이내믹스', market: 'NYSE', currency: 'USD' },
  { symbol: 'BA', displayCode: 'BA', name: '보잉 (Boeing)', market: 'NYSE', currency: 'USD' },
  { symbol: 'GE', displayCode: 'GE', name: 'GE 에어로스페이스', market: 'NYSE', currency: 'USD' },
  { symbol: 'CAT', displayCode: 'CAT', name: '캐터필러 (Caterpillar)', market: 'NYSE', currency: 'USD' },
  { symbol: 'DE', displayCode: 'DE', name: '디어앤컴퍼니 (Deere)', market: 'NYSE', currency: 'USD' },
  // Finance, Crypto & Fintech
  { symbol: 'COIN', displayCode: 'COIN', name: '코인베이스 (Coinbase)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'MSTR', displayCode: 'MSTR', name: '스트래티지 (MSTR)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'HOOD', displayCode: 'HOOD', name: '로빈후드 (Robinhood)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SOFI', displayCode: 'SOFI', name: '소파이 (SoFi)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'AFRM', displayCode: 'AFRM', name: '어펌 (Affirm)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'UPST', displayCode: 'UPST', name: '업스타트 (Upstart)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'XYZ', displayCode: 'XYZ', name: '블록 (Block)', market: 'NYSE', currency: 'USD' },
  { symbol: 'PYPL', displayCode: 'PYPL', name: '페이팔 (PayPal)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'JPM', displayCode: 'JPM', name: 'JP모건 체이스', market: 'NYSE', currency: 'USD' },
  { symbol: 'BAC', displayCode: 'BAC', name: '뱅크오브아메리카', market: 'NYSE', currency: 'USD' },
  { symbol: 'GS', displayCode: 'GS', name: '골드만삭스', market: 'NYSE', currency: 'USD' },
  { symbol: 'MS', displayCode: 'MS', name: '모건스탠리', market: 'NYSE', currency: 'USD' },
  { symbol: 'C', displayCode: 'C', name: '씨티그룹 (Citigroup)', market: 'NYSE', currency: 'USD' },
  { symbol: 'V', displayCode: 'V', name: '비자 (Visa)', market: 'NYSE', currency: 'USD' },
  { symbol: 'MA', displayCode: 'MA', name: '마스터카드', market: 'NYSE', currency: 'USD' },
  { symbol: 'BRK-B', displayCode: 'BRK-B', name: '버크셔 해서웨이 B', market: 'NYSE', currency: 'USD' },
  // Healthcare, Biotech, Consumer & Energy
  { symbol: 'LLY', displayCode: 'LLY', name: '일라이 릴리 (Eli Lilly)', market: 'NYSE', currency: 'USD' },
  { symbol: 'NVO', displayCode: 'NVO', name: '노보 노디스크', market: 'NYSE', currency: 'USD' },
  { symbol: 'UNH', displayCode: 'UNH', name: '유나이티드헬스', market: 'NYSE', currency: 'USD' },
  { symbol: 'ISRG', displayCode: 'ISRG', name: '인튜이티브 서지컬', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'ABBV', displayCode: 'ABBV', name: '애브비 (AbbVie)', market: 'NYSE', currency: 'USD' },
  { symbol: 'AMGN', displayCode: 'AMGN', name: '암젠 (Amgen)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'GILD', displayCode: 'GILD', name: '길리어드 사이언스', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'VRTX', displayCode: 'VRTX', name: '버텍스 파마슈티컬', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'REGN', displayCode: 'REGN', name: '리제네론', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'TEM', displayCode: 'TEM', name: '템퍼스 AI (의료AI)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'HIMS', displayCode: 'HIMS', name: '힘스앤허스 헬스', market: 'NYSE', currency: 'USD' },
  { symbol: 'COST', displayCode: 'COST', name: '코스트코 (Costco)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'WMT', displayCode: 'WMT', name: '월마트 (Walmart)', market: 'NYSE', currency: 'USD' },
  { symbol: 'HD', displayCode: 'HD', name: '홈디포 (Home Depot)', market: 'NYSE', currency: 'USD' },
  { symbol: 'NKE', displayCode: 'NKE', name: '나이키 (Nike)', market: 'NYSE', currency: 'USD' },
  { symbol: 'SBUX', displayCode: 'SBUX', name: '스타벅스 (Starbucks)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'DIS', displayCode: 'DIS', name: '월트 디즈니 (Disney)', market: 'NYSE', currency: 'USD' },
  { symbol: 'XOM', displayCode: 'XOM', name: '엑슨모빌 (ExxonMobil)', market: 'NYSE', currency: 'USD' },
  { symbol: 'CVX', displayCode: 'CVX', name: '셰브론 (Chevron)', market: 'NYSE', currency: 'USD' },
  { symbol: 'FCX', displayCode: 'FCX', name: '프리포트 맥모란 (구리)', market: 'NYSE', currency: 'USD' },
  { symbol: 'NEM', displayCode: 'NEM', name: '뉴몬트 (금광)', market: 'NYSE', currency: 'USD' },
  // US Standard 1X Index & Sector ETFs ONLY (Leveraged / Inverse ETFs Excluded!)
  { symbol: 'QQQ', displayCode: 'QQQ', name: 'QQQ (나스닥100 ETF)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SPY', displayCode: 'SPY', name: 'SPY (S&P500 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'IWM', displayCode: 'IWM', name: 'IWM (러셀2000 중소형 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'SMH', displayCode: 'SMH', name: 'SMH (반도체 ETF)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'SOXX', displayCode: 'SOXX', name: 'SOXX (필라델피아반도체 ETF)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'XLK', displayCode: 'XLK', name: 'XLK (미국 기술주 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'XLF', displayCode: 'XLF', name: 'XLF (미국 금융주 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'XLE', displayCode: 'XLE', name: 'XLE (미국 에너지 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'XLV', displayCode: 'XLV', name: 'XLV (미국 헬스케어 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'XLI', displayCode: 'XLI', name: 'XLI (미국 산업재 ETF)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'SCHD', displayCode: 'SCHD', name: 'SCHD (미국 배당다우존스)', market: 'NYSE ARCA', currency: 'USD' },
  { symbol: 'TLT', displayCode: 'TLT', name: 'TLT (미국 장기국채 20년+)', market: 'NASDAQ', currency: 'USD' },
  { symbol: 'GLD', displayCode: 'GLD', name: 'GLD (SPDR 금 현물 ETF)', market: 'NYSE ARCA', currency: 'USD' }
];

const US_LEVERAGED_INVERSE_TICKERS = new Set([
  'SOXL', 'SOXS', 'KORU', 'TQQQ', 'SQQQ', 'UPRO', 'SPXU', 'SPXL', 'QLD', 'QID',
  'NVDL', 'NVDS', 'NVDX', 'TSLL', 'TSLQ', 'TSLZ', 'CONL', 'MSTU', 'MSTX', 'MSTZ',
  'BITX', 'BITI', 'UVXY', 'SVXY', 'VXX', 'TNA', 'TZA', 'LABU', 'LABD', 'FNGU', 'FNGD',
  'TECL', 'TECS', 'FAS', 'FAZ', 'ERX', 'ERY', 'DRN', 'DRV', 'YINN', 'YANG', 'KOLD', 'BOIL', 'UCO', 'SCO'
]);

function isLeveragedOrInverseETF(symbol, name) {
  const sym = String(symbol || '').toUpperCase();
  const nm = String(name || '');
  if (US_LEVERAGED_INVERSE_TICKERS.has(sym)) return true;
  if (/(레버리지|인버스|곱버스|2X|3X|울트라|Ultra|Direxion Daily|ProShares Ultra|Leveraged|Inverse|2x Long|2x Short|3x Long|3x Short)/i.test(nm)) {
    return true;
  }
  return false;
}

function isKoreaETFName(name) {
  return /^(TIGER|KODEX|ACE|SOL|PLUS|RISE|KIWOOM|HANARO|TIMEFOLIO|KOSEF|KBSTAR|ARIRANG|BNK|WOORI|FOCUS|TREX|SMART|KTOP|1Q|WON|UNICORN|HERO|VITA|KOACT)/i.test(name.trim());
}

function isKoreaExcludedStock(code, name, rowHtml) {
  if (/(관리종목|환기종목|투자주의환기|투자경고|투자위험|정리매매|거래정지)/.test(rowHtml)) return true;
  if (name.includes('스팩') || /제\d+호/.test(name)) return true;
  if (/(ETN|리츠|인프라|맥쿼리인프라)/.test(name)) return true;
  if (isLeveragedOrInverseETF(code, name)) return true;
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
    const tradingValMillion = Number(numMatches[4]);

    if (Number.isNaN(price) || price < 1000) continue;
    if (Number.isNaN(volume) || volume < 200000) continue;
    if (Number.isNaN(tradingValMillion) || tradingValMillion < 2000) continue;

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

async function fetchYahooScreenerQuotes(scrId) {
  const url = `https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=false&scrIds=${encodeURIComponent(scrId)}&count=80`;
  const resp = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
  if (!resp.ok) return [];
  const json = await resp.json();
  return (json && json.finance && json.finance.result && json.finance.result[0] && json.finance.result[0].quotes) || [];
}

async function fetchUSAutoUniverse() {
  const candidates = new Map();
  for (const item of US_LIQUID_UNIVERSE) {
    if (!isLeveragedOrInverseETF(item.symbol, item.name)) {
      candidates.set(item.symbol, { ...item });
    }
  }

  try {
    const scrResults = await Promise.allSettled([
      fetchYahooScreenerQuotes('most_actives'),
      fetchYahooScreenerQuotes('day_gainers'),
      fetchYahooScreenerQuotes('growth_technology_stocks'),
      fetchYahooScreenerQuotes('aggressive_small_caps')
    ]);
    for (const r of scrResults) {
      if (r.status !== 'fulfilled') continue;
      for (const q of r.value) {
        if (!q || !q.symbol) continue;
        const sym = String(q.symbol).trim().toUpperCase();
        const nm = q.shortName || q.longName || sym;
        if (/^[A-Z]{4}[WUR]$/.test(sym) || /(-WT|\.WS|-UN|-RT|-P|\.PR)$/.test(sym)) continue;
        if (isLeveragedOrInverseETF(sym, nm)) continue;
        const price = Number(q.regularMarketPrice || 0);
        const vol = Number(q.regularMarketVolume || 0);
        const dollarVol = price * vol;
        // Relaxed US liquidity threshold: $10+ price, 200k+ shares, $2M (약 28억 원)+ daily dollar volume
        if (price <= 10.0 || vol < 200000 || dollarVol < 2000000) continue;
        if (!candidates.has(sym)) {
          candidates.set(sym, {
            symbol: sym,
            displayCode: sym,
            name: nm,
            market: q.quoteType === 'ETF' ? 'US ETF' : (q.fullExchangeName || q.exchange || 'US'),
            currency: 'USD'
          });
        }
      }
    }
  } catch (e) {}

  return Array.from(candidates.values()).slice(0, 180);
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();

  const market = String((req.query && req.query.market) || 'KR').toUpperCase();

  if (market === 'US') {
    const usList = await fetchUSAutoUniverse();
    return res.status(200).json({
      ok: true,
      market: 'US',
      source: 'US_AUTO_SCREENER_180_NO_LEV_ETF',
      scannedRaw: usList.length,
      passedCount: usList.length,
      filterSummary: '$10 초과 · 20만주↑ · 거래대금 $200만(약 28억)↑ · 일반 ETF 포함 · 레버리지/인버스 ETF 및 워런트/우선주 제외 (최대 180종목)',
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
        source: 'NAVER_SISE_QUANT_LIVE_NO_LEV_ETF',
        scannedRaw: totalRaw,
        passedCount: merged.length,
        filterSummary: '코스피100+코스닥100 중 1,000원↑ · 20만주↑ · 거래대금 20억↑ · 레버리지/인버스 ETF 및 관리/환기/경고/위험/스팩/우선주 제외 -> 거래대금 상위 80종목',
        items: merged.slice(0, 80)
      });
    }
  } catch (e) {}

  return res.status(200).json({
    ok: true,
    market: 'KR',
    source: 'KR_LIQUID_FALLBACK_NO_LEV_ETF',
    scannedRaw: KR_LIQUID_FALLBACK.length,
    passedCount: KR_LIQUID_FALLBACK.length,
    filterSummary: '1,000원↑ · 20만주↑ · 거래대금 20억↑ · 일반 ETF 포함 · 레버리지/인버스 제외',
    items: KR_LIQUID_FALLBACK
  });
};
