# K-US QUANT LAB // 한·미 토탈 증권종목분석 터미널

스마트폰 및 웹에서 PC 없이 바로 사용할 수 있도록 설계된 **한·미 전 종목 실시간 검색(`/api/search`) + 실제 일봉 시세 조회(`/api/chart`) + [천하무적 4대장] 최종 확정 수식 + 5대 군단 100점 모듈형 스코어링** 풀스택 프로젝트입니다.

## 폴더 구조
- `api/search.js` : 한국(코스피·코스닥·ETF 전종목) + 미국(NYSE·NASDAQ·AMEX·ETF 전종목) 실시간 자동완성 검색 서버리스 API
- `api/chart.js` : 한·미 전 종목 실제 일봉 OHLCV & 실시간 현재가 조회 서버리스 API (Yahoo Finance 이중화 + 네이버 금융 백업)
- `public/index.html` : 모바일 최적화 터치 검색바, 3-Pane 캔버스 차트, 천하무적 4대장 엔진, 조립식 스캐너, 5대 군단(#18~#50) 확장 모듈 UI
- `public/manifest.json` : 스마트폰 홈 화면(바탕화면) 앱 등록용 PWA 매니페스트
- `vercel.json` : Vercel 라우팅 및 CORS/캐시 설정

## 스마트폰만으로 Vercel에 배포하는 3단계
1. GitHub 모바일 웹(`github.com`)에서 새 저장소(Repository)를 만들고 위 파일들을 업로드합니다.
2. Vercel 모바일 웹(`vercel.com`)에서 GitHub 계정으로 로그인 후 해당 저장소를 선택해 **Deploy**를 누릅니다.
3. 생성된 `https://xxx.vercel.app` 주소를 갤럭시 인터넷/크롬에서 열고 **[메뉴 → 현재 페이지 추가 → 홈 화면]**을 누르면 바탕화면 전용 앱으로 설치됩니다.
