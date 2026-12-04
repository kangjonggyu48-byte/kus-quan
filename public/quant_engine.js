// K-US QUANT LAB v5.0 — Core Quant Engine & Indicators Module (UMD: Browser + Node.js)
// 오차 0% 확정 수식집:
// 1. HULL(C, n) = WMA(2 * WMA(C, Math.floor(n/2)) - WMA(C, n), Math.round(Math.sqrt(n)))
// 2. 1호 천하무적 4대장 (TEWMA 50/87 관문 + HMA 감쇠 + 어깨 손익절)
// 3. 2호 정밀눌림목 (MID9->MA10 단독 돌파 + 안전잠금 70점↑ 선취매)
// 4. 3호 출발신호 (HULL UP3 합체판: A100/B50/WMA60/SMA60/SMA20/Cond/CrossUp_B/Body_CVD_14)
// 5. 설거지 감별 3종 (w7 & ZLSMA 120정규화, 커스텀 Macd-signal7, 커스텀 TRIX 12) + 3중 차단 게이트
// 6. 4대 계기판 (Ttsf60/sig20, Body_CVD_14 %, SF20up, TxVal_Osc %, NetVol_26 %) + HULL 20/50 파동띠
// 7. 5중 하락 다이버전스 (음수 부호 대칭 보완) & 2단 파란막대 매도 신호

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KUSQuantEngineV5 = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function safeDiv(num, den, fallback) {
    if (!isFiniteNum(num) || !isFiniteNum(den) || den === 0) return fallback;
    const res = num / den;
    return Number.isFinite(res) ? res : fallback;
  }

  function isKoreanAsset(symbol, market, currency) {
    const sym = String(symbol || '');
    const mkt = String(market || '').toUpperCase();
    const cur = String(currency || '').toUpperCase();
    return (
      cur === 'KRW' || cur === '₩' ||
      ['KR', 'KSE', 'KOSPI', 'KOSDAQ', 'KONEX', 'KRX', 'KRX ETF'].includes(mkt) ||
      /^\d{6}$/.test(sym) || /\.(KS|KQ)$/i.test(sym)
    );
  }

  function formatQuantPrice(val, symbol, market, currency) {
    if (!isFiniteNum(val)) return '-';
    const isKrw = isKoreanAsset(symbol, market, currency);
    return isKrw
      ? `${Math.round(val).toLocaleString('ko-KR')}원`
      : `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  // =========================================================================
  // 1. CORE MOVING AVERAGES & REGRESSION PRIMITIVES (NaN / 0-Div Safe)
  // =========================================================================
  function calcSMA(arr, len) {
    len = Math.trunc(len);
    const n = arr.length;
    const out = new Array(n).fill(null);
    if (len <= 0 || n < len) return out;
    for (let i = len - 1; i < n; i++) {
      let sum = 0;
      let valid = true;
      for (let j = 0; j < len; j++) {
        const v = arr[i - j];
        if (!isFiniteNum(v)) { valid = false; break; }
        sum += v;
      }
      if (valid) out[i] = sum / len;
    }
    return out;
  }

  function calcSTDEV(arr, len) {
    len = Math.trunc(len);
    const n = arr.length;
    const out = new Array(n).fill(null);
    if (len <= 0 || n < len) return out;
    for (let i = len - 1; i < n; i++) {
      let sum = 0;
      let valid = true;
      for (let j = 0; j < len; j++) {
        const v = arr[i - j];
        if (!isFiniteNum(v)) { valid = false; break; }
        sum += v;
      }
      if (!valid) continue;
      const mean = sum / len;
      let sq = 0;
      for (let j = 0; j < len; j++) {
        const d = arr[i - j] - mean;
        sq += d * d;
      }
      out[i] = Math.sqrt(sq / len);
    }
    return out;
  }

  function calcEMA(arr, len) {
    len = Math.trunc(len);
    const n = arr.length;
    const out = new Array(n).fill(null);
    if (len <= 0 || n === 0) return out;
    const k = 2 / (len + 1);
    let prev = null;
    for (let i = 0; i < n; i++) {
      const v = arr[i];
      if (!isFiniteNum(v)) continue;
      prev = (prev === null) ? v : (v * k + prev * (1 - k));
      out[i] = prev;
    }
    return out;
  }

  function calcWMA(arr, len) {
    len = Math.trunc(len);
    const n = arr.length;
    const out = new Array(n).fill(null);
    if (len <= 0 || n < len) return out;
    const denom = (len * (len + 1)) / 2;
    for (let i = len - 1; i < n; i++) {
      let num = 0;
      let valid = true;
      for (let j = 0; j < len; j++) {
        const v = arr[i - j];
        if (!isFiniteNum(v)) { valid = false; break; }
        num += v * (len - j);
      }
      if (valid) out[i] = num / denom;
    }
    return out;
  }

  // 확정 HULL 공식: HULL(C, n) = WMA(2 * WMA(C, Math.floor(n/2)) - WMA(C, n), Math.round(Math.sqrt(n)))
  function calcHULL(arr, period) {
    const nLen = Math.trunc(period);
    const halfLen = Math.floor(nLen / 2);
    const sqrtLen = Math.round(Math.sqrt(nLen));
    const wmaHalf = calcWMA(arr, halfLen);
    const wmaFull = calcWMA(arr, nLen);
    const diff = arr.map((_, i) =>
      (isFiniteNum(wmaHalf[i]) && isFiniteNum(wmaFull[i])) ? (2 * wmaHalf[i] - wmaFull[i]) : null
    );
    return calcWMA(diff, sqrtLen);
  }

  // OLS LinearRegressionValue(series, period, 0) & LinearRegressionSlope(series, period)
  function calcLinReg(arr, period) {
    const len = Math.trunc(period);
    const n = arr.length;
    const valOut = new Array(n).fill(null);
    const slopeOut = new Array(n).fill(null);
    if (len < 2 || n < len) return { value: valOut, slope: slopeOut };

    const xMean = (len - 1) / 2.0;
    let den = 0;
    for (let k = 0; k < len; k++) {
      const dx = k - xMean;
      den += dx * dx;
    }
    if (den === 0) return { value: valOut, slope: slopeOut };

    for (let i = len - 1; i < n; i++) {
      let ySum = 0;
      let valid = true;
      for (let k = 0; k < len; k++) {
        const v = arr[i - (len - 1 - k)];
        if (!isFiniteNum(v)) { valid = false; break; }
        ySum += v;
      }
      if (!valid) continue;
      const yMean = ySum / len;
      let num = 0;
      for (let k = 0; k < len; k++) {
        const v = arr[i - (len - 1 - k)];
        num += (k - xMean) * (v - yMean);
      }
      const slope = num / den;
      const endpointVal = yMean + slope * (len - 1 - xMean);
      valOut[i] = endpointVal;
      slopeOut[i] = slope;
    }
    return { value: valOut, slope: slopeOut };
  }

  function calcParabolicSAR(H, L, C, step = 0.02, maxStep = 0.2) {
    const n = C.length;
    const sar = new Array(n).fill(null);
    if (n === 0) return sar;
    if (n === 1) {
      sar[0] = L[0];
      return sar;
    }

    let isLong = C[1] >= C[0];
    let curSar = isLong ? L[0] : H[0];
    let ep = isLong ? Math.max(H[0], H[1]) : Math.min(L[0], L[1]);
    let af = step;
    sar[0] = curSar;
    sar[1] = curSar;

    for (let i = 2; i < n; i++) {
      curSar = curSar + af * (ep - curSar);
      if (isLong) {
        curSar = Math.min(curSar, L[i - 1], L[i - 2]);
        if (L[i] < curSar) {
          isLong = false;
          curSar = ep;
          ep = L[i];
          af = step;
        } else {
          if (H[i] > ep) {
            ep = H[i];
            af = Math.min(maxStep, af + step);
          }
        }
      } else {
        curSar = Math.max(curSar, H[i - 1], H[i - 2]);
        if (H[i] > curSar) {
          isLong = true;
          curSar = ep;
          ep = H[i];
          af = step;
        } else {
          if (L[i] < ep) {
            ep = L[i];
            af = Math.min(maxStep, af + step);
          }
        }
      }
      sar[i] = curSar;
    }
    return sar;
  }

  // =========================================================================
  // 2. UNIFIED DEFENSE FILTER (KR & US, ETF Always Included)
  // =========================================================================
  function evaluateDefenseFilter(candles, meta = {}) {
    const n = candles.length;
    const last = candles[n - 1];
    const prev = candles[n - 2] || last;
    const isKR = isKoreanAsset(meta.symbol, meta.market, meta.currency);
    const sym = String(meta.symbol || '').toUpperCase();
    const disp = String(meta.displayCode || '').toUpperCase();
    const name = String(meta.name || '');

    const gapPct = prev.close > 0 ? ((last.open / prev.close) - 1.0) * 100.0 : 0.0;
    const rng = last.high - last.low;
    let wickPct = 0.0;
    if (rng > 0) {
      wickPct = ((last.high - Math.max(last.open, last.close)) / rng) * 100.0;
    } else {
      wickPct = last.close >= prev.close ? 0.0 : 100.0;
    }

    const excludes = [];
    const US_LEV_SET = new Set(['SOXL','SOXS','KORU','TQQQ','SQQQ','UPRO','SPXU','SPXL','QLD','QID','NVDL','NVDS','NVDX','TSLL','TSLQ','TSLZ','CONL','MSTU','MSTX','MSTZ','BITX','BITI','UVXY','SVXY','VXX','TNA','TZA','LABU','LABD','FNGU','FNGD','TECL','TECS','FAS','FAZ']);
    const isLevETF = US_LEV_SET.has(disp) || US_LEV_SET.has(sym) || /(레버리지|인버스|곱버스|2X|3X|울트라|Ultra|Direxion Daily|ProShares Ultra|Leveraged|Inverse)/i.test(name);
    if (isLevETF) excludes.push('레버리지/인버스 ETF 제외');

    if (isKR) {
      if (last.close < 1000) excludes.push('1,000원 미만 동전주');
      if ((last.close * last.volume) < 2000000000) excludes.push('거래대금 20억 미만');
      if (name.includes('스팩') || /제\d+호/.test(name)) excludes.push('SPAC 제외');
      if (/(관리종목|환기종목|투자경고|투자위험|정리매매|거래정지)/.test(name)) excludes.push('경보/관리종목 제외');
      const isETF = String(meta.market || '').includes('ETF') || /^(TIGER|KODEX|ACE|SOL|PLUS|RISE|KIWOOM|HANARO|TIMEFOLIO|KOSEF|KBSTAR|ARIRANG|BNK|WOORI|FOCUS|TREX|SMART|KTOP|1Q|WON|UNICORN|HERO|VITA|KOACT)/i.test(name);
      if (!isETF) {
        if (/(우|우B|우C|\(전환\))$/.test(name) || (/^\d{6}$/.test(disp) && !disp.endsWith('0') && !disp.startsWith('5') && !disp.startsWith('7'))) {
          excludes.push('우선주 제외');
        }
      }
    } else {
      if (last.close <= 10.0) excludes.push('$10 이하 저가주');
      if ((last.close * last.volume) < 2000000) excludes.push('거래대금 $200만 미만');
      const baseTicker = disp || sym;
      if (/^[A-Z]{4}[WUR]$/.test(baseTicker) || /(-WT|\.WS|-UN|-RT|-P|\.PR)$/.test(baseTicker)) {
        excludes.push('워런트/유닛/우선주 제외');
      }
    }

    if (last.volume < 200000) excludes.push('일거래량 20만주 미만');
    if (Math.abs(gapPct) >= 10.0) excludes.push(`시가갭 ${gapPct.toFixed(1)}% 과열`);
    if (wickPct >= 50.0) excludes.push(`윗꼬리 ${wickPct.toFixed(1)}% 매물출회`);

    return {
      filter_ok: excludes.length === 0,
      gap_pct: Number(gapPct.toFixed(2)),
      wick_pct: Number(wickPct.toFixed(2)),
      volume: Math.round(last.volume),
      exclude_reasons: excludes
    };
  }

  // =========================================================================
  // 3. COMMON v5.0 SERIES:
  //    - 3호 출발신호 (HULL UP3)
  //    - 설거지 감별 3종 (w7 & ZLSMA 120정규화, 커스텀 Macd-signal7, 커스텀 TRIX 12)
  //    - 4대 계기판 (Ttsf60/sig20, Body_CVD_14 %, SF20up, TxVal_Osc %, NetVol_26 %)
  //    - HULL 20/50 파동띠 & 2단 파란막대 매도 신호
  //    - 5중 하락 다이버전스 (음수 부호 대칭 보완)
  // =========================================================================
  function computeV5CommonSignals(candles, options = {}) {
    const shortPeriod = options.shortPeriod === 14 ? 14 : 20;
    const n = candles.length;
    const O = candles.map(d => d.open);
    const H = candles.map(d => d.high);
    const L = candles.map(d => d.low);
    const C = candles.map(d => d.close);
    const V = candles.map(d => d.volume);

    const mid9 = new Array(n).fill(null);
    for (let i = 8; i < n; i++) {
      let hh = -Infinity, ll = Infinity;
      for (let j = 0; j < 9; j++) {
        if (H[i - j] > hh) hh = H[i - j];
        if (L[i - j] < ll) ll = L[i - j];
      }
      mid9[i] = (hh + ll) / 2.0;
    }

    // --- HULL(C, 20), HULL(C, 50), HULL(C, shortPeriod) ---
    const HMA20 = calcHULL(C, 20);
    const HMA50 = calcHULL(C, 50);
    const HMA_short = (shortPeriod === 20) ? HMA20 : calcHULL(C, shortPeriod);

    // B (HULL20 기울기) & B1 (HULL50 기울기) & Slope_S
    const B = new Array(n).fill(0);
    const B1 = new Array(n).fill(0);
    const Slope_S = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      if (isFiniteNum(HMA20[i]) && isFiniteNum(HMA20[i - 1]) && C[i] !== 0) {
        B[i] = safeDiv(HMA20[i] - HMA20[i - 1], C[i], 0);
      }
      if (isFiniteNum(HMA50[i]) && isFiniteNum(HMA50[i - 1]) && C[i] !== 0) {
        B1[i] = safeDiv(HMA50[i] - HMA50[i - 1], C[i], 0);
      }
      if (isFiniteNum(HMA_short[i]) && isFiniteNum(HMA_short[i - 1]) && C[i] !== 0) {
        Slope_S[i] = safeDiv(HMA_short[i] - HMA_short[i - 1], C[i], 0);
      }
    }

    // --- TxVal_Osc = EMA(H * V, 13) - EMA(H * V, 39) ---
    const HV = H.map((h, i) => h * V[i]);
    const emaHV13 = calcEMA(HV, 13);
    const emaHV39 = calcEMA(HV, 39);
    const TxVal_Osc = HV.map((_, i) =>
      (isFiniteNum(emaHV13[i]) && isFiniteNum(emaHV39[i])) ? (emaHV13[i] - emaHV39[i]) : 0
    );
    const TxVal_pct = HV.map((_, i) =>
      (isFiniteNum(emaHV39[i]) && emaHV39[i] !== 0) ? safeDiv(TxVal_Osc[i], emaHV39[i], 0) * 100 : 0
    );

    // --- Body_CVD_14 = EMA((H === L ? 0 : ((C - O) / (H - L)) * V), 14) ---
    const rawBody = C.map((c, i) => (H[i] === L[i]) ? 0 : safeDiv(c - O[i], H[i] - L[i], 0) * V[i]);
    const emaBody14 = calcEMA(rawBody, 14);
    const emaV14 = calcEMA(V, 14);
    const Body_CVD_14 = emaBody14.map(v => isFiniteNum(v) ? v : 0);
    const Body_CVD_pct = Body_CVD_14.map((v, i) =>
      (isFiniteNum(emaV14[i]) && emaV14[i] !== 0) ? safeDiv(v, emaV14[i], 0) * 100 : 0
    );

    // --- SF20up = ((C - LL20) / (HH20 - LL20)) * 100 ---
    const SF20up = new Array(n).fill(50);
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i - 19);
      let hh = -Infinity, ll = Infinity;
      for (let j = start; j <= i; j++) {
        if (H[j] > hh) hh = H[j];
        if (L[j] < ll) ll = L[j];
      }
      SF20up[i] = (hh === ll) ? 50 : safeDiv(C[i] - ll, hh - ll, 0.5) * 100;
    }

    // --- NetVol_26: nVolAccum = SUM(sign(C-O)*V, 26), nRes = nVolAccum/26, NetVol_26_pct ---
    const signedVol = C.map((c, i) => (c > O[i] ? V[i] : (c < O[i] ? -V[i] : 0)));
    const nVolAccum = new Array(n).fill(0);
    const nRes = new Array(n).fill(0);
    const NetVol_26_pct = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i - 25);
      let sVol = 0, totV = 0;
      for (let j = start; j <= i; j++) {
        sVol += signedVol[j];
        totV += V[j];
      }
      nVolAccum[i] = sVol;
      nRes[i] = sVol / 26.0;
      NetVol_26_pct[i] = (totV === 0) ? 0 : safeDiv(sVol, totV, 0) * 100;
    }

    // --- 추세 온도계 (영웅문 원본 Ttsf 60, sig 20) ---
    const lr60 = calcLinReg(C, 60);
    const T_tsf = C.map((_, i) =>
      (isFiniteNum(lr60.value[i]) && isFiniteNum(lr60.slope[i])) ? (lr60.value[i] + lr60.slope[i]) : null
    );
    const Tf = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      if (isFiniteNum(T_tsf[i]) && isFiniteNum(T_tsf[i - 1]) && T_tsf[i - 1] !== 0) {
        Tf[i] = safeDiv(T_tsf[i] - T_tsf[i - 1], T_tsf[i - 1], 0) * 100;
      }
    }
    const emaTf20 = calcEMA(Tf, 20);
    const Tfs = emaTf20.map(v => isFiniteNum(v) ? v : 0);

    // --- 커스텀 Macd-signal7 구름대 ---
    const ema12 = calcEMA(C, 12);
    const ema26 = calcEMA(C, 26);
    const M = C.map((_, i) => (isFiniteNum(ema12[i]) && isFiniteNum(ema26[i])) ? (ema12[i] - ema26[i]) : 0);
    const emaM9 = calcEMA(M, 9);
    const Ms = emaM9.map(v => isFiniteNum(v) ? v : 0);
    const emaMs7 = calcEMA(Ms, 7);
    const Ms7 = emaMs7.map(v => isFiniteNum(v) ? v : 0);

    // --- 커스텀 TRIX(12) 구름대 ---
    const te1 = calcEMA(C, 12);
    const te2 = calcEMA(te1, 12);
    const te3 = calcEMA(te2, 12);
    const TR = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      if (isFiniteNum(te3[i]) && isFiniteNum(te3[i - 1]) && te3[i - 1] !== 0) {
        TR[i] = safeDiv(te3[i] - te3[i - 1], te3[i - 1], 0) * 100;
      }
    }
    const emaTR9 = calcEMA(TR, 9);
    const TS = emaTR9.map(v => isFiniteNum(v) ? v : 0);
    const emaTS10 = calcEMA(TS, 10);
    const TS10 = emaTS10.map(v => isFiniteNum(v) ? v : 0);

    // --- w7 (7w) & ZLSMA (기간 = 120 정규화) ---
    const SMA20 = calcSMA(C, 20);
    const Stoch5 = new Array(n).fill(50);
    for (let i = 4; i < n; i++) {
      let hh5 = -Infinity, ll5 = Infinity;
      for (let j = 0; j < 5; j++) {
        if (H[i - j] > hh5) hh5 = H[i - j];
        if (L[i - j] < ll5) ll5 = L[i - j];
      }
      Stoch5[i] = (hh5 === ll5) ? 50 : safeDiv(C[i] - ll5, hh5 - ll5, 0.5) * 100;
    }
    const emaStoch5_3 = calcEMA(Stoch5, 3);

    const TP = C.map((c, i) => (H[i] + L[i] + c) / 3.0);
    const smaTP20 = calcSMA(TP, 20);
    const CCI20 = new Array(n).fill(0);
    for (let i = 19; i < n; i++) {
      if (!isFiniteNum(smaTP20[i])) continue;
      let mdSum = 0;
      for (let j = 0; j < 20; j++) mdSum += Math.abs(TP[i - j] - smaTP20[i]);
      const md = mdSum / 20.0;
      CCI20[i] = (md === 0) ? 0 : safeDiv(TP[i] - smaTP20[i], 0.015 * md, 0);
    }

    const sarArr = calcParabolicSAR(H, L, C, 0.02, 0.2);

    const adBar = C.map((c, i) => (H[i] === L[i]) ? 0 : safeDiv((c - L[i]) - (H[i] - c), H[i] - L[i], 0) * V[i]);
    const adCum = new Array(n).fill(0);
    for (let i = 0; i < n; i++) adCum[i] = (i === 0 ? 0 : adCum[i - 1]) + adBar[i];
    const emaAD3 = calcEMA(adCum, 3);
    const emaAD10 = calcEMA(adCum, 10);

    const bSum = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const b1 = (M[i] > Ms[i]) ? 1 : -1;
      const b2 = (isFiniteNum(SMA20[i]) && C[i] > SMA20[i]) ? 1 : -1;
      const b3 = (i >= 12 && C[i - 12] !== 0 && safeDiv(C[i] - C[i - 12], C[i - 12], 0) * 100 > 0) ? 1 : -1;
      const b4 = (isFiniteNum(emaStoch5_3[i]) && emaStoch5_3[i] > 50) ? 1 : -1;
      const b5 = (CCI20[i] > 0) ? 1 : -1;
      const b6 = (isFiniteNum(sarArr[i]) && C[i] > sarArr[i]) ? 1 : -1;
      const b7 = (isFiniteNum(emaAD3[i]) && isFiniteNum(emaAD10[i]) && (emaAD3[i] - emaAD10[i]) > 0) ? 1 : -1;
      bSum[i] = b1 + b2 + b3 + b4 + b5 + b6 + b7;
    }
    const emaBB9 = calcEMA(bSum, 9);
    const BB = emaBB9.map(v => isFiniteNum(v) ? v : 0);

    const w7 = new Array(n).fill(50);
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i - 119);
      let hhBB = -Infinity, llBB = Infinity;
      for (let j = start; j <= i; j++) {
        if (BB[j] > hhBB) hhBB = BB[j];
        if (BB[j] < llBB) llBB = BB[j];
      }
      w7[i] = (hhBB === llBB) ? 50 : safeDiv(BB[i] - llBB, hhBB - llBB, 0.5) * 100;
    }

    const lr1 = calcLinReg(C, 50).value;
    const lr2 = calcLinReg(lr1, 50).value;
    const Z = C.map((_, i) => (isFiniteNum(lr1[i]) && isFiniteNum(lr2[i])) ? (lr1[i] + (lr1[i] - lr2[i])) : null);
    const ZLSMA = new Array(n).fill(50);
    for (let i = 0; i < n; i++) {
      const start = Math.max(0, i - 119);
      let hhZ = -Infinity, llZ = Infinity, cnt = 0;
      for (let j = start; j <= i; j++) {
        if (isFiniteNum(Z[j])) {
          if (Z[j] > hhZ) hhZ = Z[j];
          if (Z[j] < llZ) llZ = Z[j];
          cnt++;
        }
      }
      if (cnt < 2 || !isFiniteNum(Z[i]) || hhZ === llZ) {
        ZLSMA[i] = 50;
      } else {
        ZLSMA[i] = safeDiv(Z[i] - llZ, hhZ - llZ, 0.5) * 100;
      }
    }

    // --- 3호 · 출발 신호 (HULL UP3 합체판, 당일 ON/OFF 전용) ---
    const A100 = calcEMA(C, 112);
    const B50 = calcEMA(C, 50);
    const WMA20 = calcWMA(C, 20);
    const SMA60 = calcSMA(C, 60);
    const WMA60 = calcWMA(C, 60);

    const engine3Series = C.map((c, i) => {
      if (i < 2) return false;
      if (!isFiniteNum(A100[i]) || !isFiniteNum(B50[i]) || !isFiniteNum(WMA60[i]) || !isFiniteNum(SMA60[i]) || !isFiniteNum(SMA20[i]) || !isFiniteNum(WMA20[i])) {
        return false;
      }
      const alignOk = (c > A100[i]) && (B50[i] > A100[i]) && (WMA60[i] > SMA60[i]) && (SMA20[i] > WMA60[i]);
      const cond = (WMA20[i] > SMA20[i]) || (WMA20[i] < SMA20[i] && TxVal_Osc[i] !== 0 && TxVal_Osc[i] > TxVal_Osc[i - 1]);
      const crossUpB = (B[i - 1] <= 0.001 && B[i] > 0.001);
      const bodyOk = Body_CVD_14[i] > 0;
      return Boolean(alignOk && cond && crossUpB && bodyOk);
    });

    const lastIdx = n - 1;
    const e3Checks = [
      { code: 'E3_1', name: '장기추세 상회 (C > EMA112)', passed: isFiniteNum(A100[lastIdx]) && C[lastIdx] > A100[lastIdx] },
      { code: 'E3_2', name: '중장기 골든배열 (EMA50 > EMA112)', passed: isFiniteNum(B50[lastIdx]) && isFiniteNum(A100[lastIdx]) && B50[lastIdx] > A100[lastIdx] },
      { code: 'E3_3', name: '60일 가중정배열 (WMA60 > SMA60)', passed: isFiniteNum(WMA60[lastIdx]) && isFiniteNum(SMA60[lastIdx]) && WMA60[lastIdx] > SMA60[lastIdx] },
      { code: 'E3_4', name: '단중기 정배열 (SMA20 > WMA60)', passed: isFiniteNum(SMA20[lastIdx]) && isFiniteNum(WMA60[lastIdx]) && SMA20[lastIdx] > WMA60[lastIdx] },
      {
        code: 'E3_5',
        name: '20일 추세·거래열기 (Cond)',
        passed: isFiniteNum(WMA20[lastIdx]) && isFiniteNum(SMA20[lastIdx]) && (
          (WMA20[lastIdx] > SMA20[lastIdx]) ||
          (WMA20[lastIdx] < SMA20[lastIdx] && TxVal_Osc[lastIdx] !== 0 && lastIdx > 0 && TxVal_Osc[lastIdx] > TxVal_Osc[lastIdx - 1])
        )
      },
      { code: 'E3_6', name: 'HULL20 기울기 돌파 (CrossUp B > 0.001)', passed: lastIdx >= 1 && B[lastIdx - 1] <= 0.001 && B[lastIdx] > 0.001 },
      { code: 'E3_7', name: '큰손 매집 양전환 (Body_CVD_14 > 0)', passed: Body_CVD_14[lastIdx] > 0 }
    ];

    // --- 5중 하락 다이버전스 엔진 (음수 부호 대칭 보완 확정본) ---
    const divResult = compute5FoldBearishDivergence(H, {
      Tf,
      B,
      Body_CVD_14,
      NetVol_26: nVolAccum,
      TxVal_Osc
    });

    // --- 2단 파란막대 매도 신호 & HULL 20/50 파동띠 ---
    const crossDownSlope = lastIdx >= 1 && (Slope_S[lastIdx - 1] >= B1[lastIdx - 1] && Slope_S[lastIdx] < B1[lastIdx]);
    const crossDownMs = lastIdx >= 1 && (Ms[lastIdx - 1] >= Ms7[lastIdx - 1] && Ms[lastIdx] < Ms7[lastIdx]);
    const maxSF15 = Math.max(...SF20up.slice(Math.max(0, n - 15)));

    const blueBar1 = Boolean(
      lastIdx >= 1 &&
      TxVal_Osc[lastIdx] > 0 &&
      TxVal_Osc[lastIdx] < TxVal_Osc[lastIdx - 1] &&
      crossDownSlope
    );

    const blueBar2 = Boolean(
      lastIdx >= 1 &&
      maxSF15 >= 75 &&
      ((crossDownSlope && Ms[lastIdx] < Ms7[lastIdx]) || (Slope_S[lastIdx] < B1[lastIdx] && crossDownMs))
    );

    const hullRibbonCrossUp = lastIdx >= 1 && (B[lastIdx - 1] < B1[lastIdx - 1] && B[lastIdx] >= B1[lastIdx]);
    const hullRibbonCrossDown = lastIdx >= 1 && (B[lastIdx - 1] >= B1[lastIdx - 1] && B[lastIdx] < B1[lastIdx]);

    // --- 3중 설거지 차단 게이트 ---
    const gate1_w7 = Boolean(
      (ZLSMA[lastIdx] >= 50 && w7[lastIdx] < ZLSMA[lastIdx]) ||
      (ZLSMA[lastIdx] >= 60 && lastIdx >= 2 && w7[lastIdx] < w7[lastIdx - 1] && w7[lastIdx - 1] < w7[lastIdx - 2])
    );
    const gate2_macd = Boolean(Ms[lastIdx] < Ms7[lastIdx]);
    const gate3_div = Boolean(divResult.count >= 3 && divResult.hasSupplyDiv);

    const gateViolations = [];
    if (gate1_w7) gateViolations.push('7w 이탈');
    if (gate2_macd) gateViolations.push('Macd 초록');
    if (gate3_div) gateViolations.push(`다이버전스 ${divResult.count}/5`);

    const isSGradeGold = Boolean(gateViolations.length === 0 && (Ms[lastIdx] > Ms7[lastIdx]) && (w7[lastIdx] >= ZLSMA[lastIdx]));

    // --- 추세 온도계 4상태 판독 ---
    const tfNow = Tf[lastIdx];
    const tfsNow = Tfs[lastIdx];
    let tsfState = { code: 'ACCEL_DOWN', label: '🔵 하락 가속', color: 'text-blue-400', badgeBg: 'bg-blue-500/15 border-blue-500/40' };
    if (tfNow > 0 && tfNow > tfsNow) {
      tsfState = { code: 'ACCEL_UP', label: '🔴 상승 가속', color: 'text-rose-400', badgeBg: 'bg-rose-500/15 border-rose-500/40' };
    } else if (tfNow > 0 && tfNow <= tfsNow) {
      tsfState = { code: 'SLOW_UP', label: '🟢 상승 둔화·식음', color: 'text-emerald-400', badgeBg: 'bg-emerald-500/15 border-emerald-500/40' };
    } else if (tfNow < 0 && tfNow >= tfsNow) {
      tsfState = { code: 'SLOW_DOWN', label: '🟠 하락 둔화', color: 'text-amber-400', badgeBg: 'bg-amber-500/15 border-amber-500/40' };
    }

    return {
      hasMinBars: n >= 280,
      barCount: n,
      series: {
        MID9: mid9,
        HMA20, HMA50, HMA_short, B, B1, Slope_S,
        TxVal_Osc, TxVal_pct, Body_CVD_14, Body_CVD_pct,
        SF20up, nVolAccum, nRes, NetVol_26_pct,
        Tf, Tfs, M, Ms, Ms7, TR, TS, TS10, w7, ZLSMA,
        engine3Series
      },
      engine3: {
        is_on: Boolean(engine3Series[lastIdx]),
        passed_cnt: e3Checks.filter(x => x.passed).length,
        total_cnt: e3Checks.length,
        checks: e3Checks,
        B_now: B[lastIdx],
        B_prev: lastIdx >= 1 ? B[lastIdx - 1] : 0,
        Body_CVD_14: Body_CVD_14[lastIdx],
        TxVal_Osc: TxVal_Osc[lastIdx]
      },
      gauges: {
        tsf: { Tf: tfNow, Tfs: tfsNow, state: tsfState },
        bodyCvd: {
          value: Body_CVD_14[lastIdx],
          pct: Body_CVD_pct[lastIdx],
          isPositive: Body_CVD_14[lastIdx] > 0
        },
        sf20up: {
          value: SF20up[lastIdx],
          zone: SF20up[lastIdx] >= 85 ? '과열 (85+)' : (SF20up[lastIdx] >= 50 ? '강세 (50~84)' : '약세 (50↓)')
        },
        txVal: {
          value: TxVal_Osc[lastIdx],
          pct: TxVal_pct[lastIdx],
          isPeakOut: TxVal_Osc[lastIdx] > 0 && lastIdx >= 1 && TxVal_Osc[lastIdx] < TxVal_Osc[lastIdx - 1]
        },
        netVol26: {
          nVolAccum: nVolAccum[lastIdx],
          nRes: nRes[lastIdx],
          pct: NetVol_26_pct[lastIdx]
        }
      },
      clouds: {
        w7: w7[lastIdx],
        ZLSMA: ZLSMA[lastIdx],
        w7_healthy: w7[lastIdx] >= ZLSMA[lastIdx],
        macd: {
          M: M[lastIdx],
          Ms: Ms[lastIdx],
          Ms7: Ms7[lastIdx],
          isPurple: Ms[lastIdx] > Ms7[lastIdx],
          isEarlyWeak: M[lastIdx] < Ms[lastIdx]
        },
        trix: {
          TR: TR[lastIdx],
          TS: TS[lastIdx],
          TS10: TS10[lastIdx],
          isGreen: TS[lastIdx] > TS10[lastIdx]
        },
        hullRibbon: {
          B: B[lastIdx],
          B1: B1[lastIdx],
          isPink: B[lastIdx] >= B1[lastIdx],
          crossUp: hullRibbonCrossUp,
          crossDown: hullRibbonCrossDown
        }
      },
      washGate: {
        gate1_w7,
        gate2_macd,
        gate3_div,
        violations: gateViolations,
        isBlocked: gateViolations.length > 0,
        isSGradeGold
      },
      divergence: divResult,
      sellSignals: {
        shortPeriod,
        blueBar1,
        blueBar2,
        maxSF15
      }
    };
  }

  // =========================================================================
  // 4. 5-FOLD BEARISH DIVERGENCE ENGINE (Symmetric Negative Sign Formula)
  // =========================================================================
  function compute5FoldBearishDivergence(H, indMap) {
    const n = H.length;
    const detectors = [
      { id: 'D1_TSF', axis: 'price', name: '① TSF60 추세탄력', arr: indMap.Tf, m: 0.15 },
      { id: 'D2_HULL', axis: 'price', name: '② HULL20 기울기', arr: indMap.B, m: 0.15 },
      { id: 'D3_CVD', axis: 'supply', name: '③ 큰손매집(CVD)', arr: indMap.Body_CVD_14, m: 0.15 },
      { id: 'D4_NVOL', axis: 'supply', name: '④ 26일 순거래량', arr: indMap.NetVol_26, m: 0.30 },
      { id: 'D5_TXVAL', axis: 'heat', name: '⑤ 거래열기(TxVal)', arr: indMap.TxVal_Osc, m: 0.15 }
    ];

    if (n < 20) {
      return {
        count: 0,
        hasPriceDiv: false,
        hasSupplyDiv: false,
        hasHeatDiv: false,
        isArmed2of5: false,
        isTypeBHeatSpike: false,
        stageLabel: '🟢 정상 (0/5)',
        items: detectors.map(d => ({ ...d, triggered: false, I1: 0, I2: 0 }))
      };
    }

    // Recent peak P2 within the last 3 bars
    let idx2 = n - 1;
    for (let j = Math.max(0, n - 3); j < n; j++) {
      if (H[j] >= H[idx2]) idx2 = j;
    }
    const P2 = H[idx2];

    // Swing highs P1 (left 3 bars, right 3 bars) within 10 ~ 60 bars ago
    const winStart = Math.max(3, n - 60);
    const winEnd = Math.min(n - 4, n - 10);
    const swingHighs = [];
    for (let i = winStart; i <= winEnd; i++) {
      const h0 = H[i];
      if (
        h0 >= H[i - 1] && h0 >= H[i - 2] && h0 >= H[i - 3] &&
        h0 >= H[i + 1] && h0 >= H[i + 2] && h0 >= H[i + 3]
      ) {
        swingHighs.push({ idx: i, price: h0 });
      }
    }

    let chosenP1 = null;
    for (const sh of swingHighs) {
      if (P2 >= sh.price * 0.99) {
        if (!chosenP1 || sh.price > chosenP1.price) {
          chosenP1 = sh;
        }
      }
    }

    const items = detectors.map(det => {
      if (!chosenP1) {
        return { id: det.id, axis: det.axis, name: det.name, triggered: false, I1: 0, I2: det.arr[n - 1] || 0 };
      }
      const idx1 = chosenP1.idx;
      const I1 = Math.max(
        det.arr[Math.max(0, idx1 - 1)],
        det.arr[idx1],
        det.arr[Math.min(n - 1, idx1 + 1)]
      );
      const I2 = Math.max(
        det.arr[Math.max(0, idx2 - 1)],
        det.arr[idx2],
        det.arr[Math.min(n - 1, idx2 + 1)]
      );
      const I_now = det.arr[n - 1];

      // Symmetric negative-sign-safe bearish divergence condition
      const isBearishDiv = (I1 === 0)
        ? (I2 < 0)
        : (I2 <= I1 - Math.abs(I1) * det.m);

      // Immediate invalidation if indicator breaks above I1
      const invalidated = (I_now > I1);
      const triggered = Boolean(isBearishDiv && !invalidated);

      return { id: det.id, axis: det.axis, name: det.name, triggered, I1, I2 };
    });

    const activeItems = items.filter(x => x.triggered);
    const count = activeItems.length;
    const hasPriceDiv = activeItems.some(x => x.axis === 'price');
    const hasSupplyDiv = activeItems.some(x => x.axis === 'supply');
    const hasHeatDiv = activeItems.some(x => x.axis === 'heat');
    const isArmed2of5 = Boolean(count >= 2 && hasPriceDiv && hasSupplyDiv);

    const txArr = indMap.TxVal_Osc;
    const tx60Max = Math.max(...txArr.slice(Math.max(0, n - 60)));
    const txRecentMax = Math.max(...txArr.slice(Math.max(0, n - 5)));
    const isTypeBHeatSpike = Boolean(
      tx60Max > 0 &&
      txRecentMax >= tx60Max * 0.95 &&
      txArr[n - 1] > 0 &&
      txArr[n - 1] < txArr[n - 2]
    );

    let stageLabel = `🟢 정상 (${count}/5)`;
    if (count >= 4) stageLabel = `🚨 고점경보 (${count}/5)`;
    else if (count >= 3 && hasSupplyDiv) stageLabel = `🟠 매도준비 (${count}/5)`;
    else if (isArmed2of5) stageLabel = `🟡 주의·교차 (${count}/5)`;
    else if (count >= 1) stageLabel = `⚪ 관찰 (${count}/5)`;

    return {
      count,
      hasPriceDiv,
      hasSupplyDiv,
      hasHeatDiv,
      isArmed2of5,
      isTypeBHeatSpike,
      stageLabel,
      P1: chosenP1 ? chosenP1.price : null,
      P2,
      items
    };
  }

  // =========================================================================
  // 5. ENGINE 01: [1호 천하무적 4대장] (TEWMA 50/87 Gate + HMA Decay + Shoulder Exit)
  // =========================================================================
  function calcCommander1TEWMA(closeArr, length = 50, multi = 1.75) {
    const n = closeArr.length;
    const len1 = Math.trunc(length);
    const len2 = Math.trunc(length * multi);
    if (n < len2 + 20) return { gatePass: false, tewma: new Array(n).fill(null) };

    const wma1 = calcWMA(closeArr, len1);
    const ema1_1 = calcEMA(wma1, len1);
    const ema1_2 = calcEMA(ema1_1, len1);
    const ema1_3 = calcEMA(ema1_2, len1);
    const tewma1 = closeArr.map((_, i) =>
      (isFiniteNum(ema1_1[i]) && isFiniteNum(ema1_2[i]) && isFiniteNum(ema1_3[i]))
        ? (3 * ema1_1[i] - 3 * ema1_2[i] + ema1_3[i])
        : null
    );

    const wma2 = calcWMA(closeArr, len2);
    const ema2_1 = calcEMA(wma2, len2);
    const ema2_2 = calcEMA(ema2_1, len2);
    const ema2_3 = calcEMA(ema2_2, len2);
    const tewma2 = closeArr.map((_, i) =>
      (isFiniteNum(ema2_1[i]) && isFiniteNum(ema2_2[i]) && isFiniteNum(ema2_3[i]))
        ? (3 * ema2_1[i] - 3 * ema2_2[i] + ema2_3[i])
        : null
    );

    const tewma = closeArr.map((_, i) =>
      (isFiniteNum(tewma1[i]) && isFiniteNum(tewma2[i])) ? ((tewma1[i] + tewma2[i]) / 2.0) : null
    );
    const currVal = tewma[n - 1], prevVal = tewma[n - 2];
    if (!isFiniteNum(currVal) || !isFiniteNum(prevVal)) {
      return { gatePass: false, tewma };
    }
    return { gatePass: Boolean(currVal > prevVal), tewma };
  }

  function analyzeEngine1BigFour(candles, meta = {}, defenseInfo = { filter_ok: true, exclude_reasons: [] }, v5Common = null) {
    const n = candles.length;
    const C = candles.map(d => d.close);
    const O = candles.map(d => d.open);
    const H = candles.map(d => d.high);
    const L = candles.map(d => d.low);
    const V = candles.map(d => d.volume);

    const common = v5Common || computeV5CommonSignals(candles);
    const cmd1 = calcCommander1TEWMA(C, 50, 1.75);
    const TEWMA = cmd1.tewma;

    const BB_Mid = calcSMA(C, 20);
    const SD20 = calcSTDEV(C, 20);
    const BB_Up = BB_Mid.map((m, i) => (isFiniteNum(m) && isFiniteNum(SD20[i])) ? m + 2 * SD20[i] : null);
    const BB_Down = BB_Mid.map((m, i) => (isFiniteNum(m) && isFiniteNum(SD20[i])) ? m - 2 * SD20[i] : null);
    const BW_Pct = C.map((c, i) => (isFiniteNum(BB_Up[i]) && isFiniteNum(BB_Down[i]) && c > 0) ? ((BB_Up[i] - BB_Down[i]) * 100 / c) : null);
    const BW_Mid = calcSMA(BW_Pct, 100);
    const BW_SD = calcSTDEV(BW_Pct, 100);
    const BW_Down = BW_Mid.map((m, i) => (isFiniteNum(m) && isFiniteNum(BW_SD[i])) ? m - BW_SD[i] : null);
    const MA50 = calcSMA(C, 50);
    const VMA20 = calcSMA(V, 20);

    const wma10 = calcWMA(C, 10);
    const wma20 = calcWMA(C, 20);
    const diffHull = C.map((_, i) => (isFiniteNum(wma10[i]) && isFiniteNum(wma20[i])) ? (2 * wma10[i] - wma20[i]) : null);
    const HMA = calcWMA(diffHull, 4);

    const signedVol = C.map((c, i) => c > O[i] ? V[i] : (c < O[i] ? -V[i] : 0));
    const nRes20 = calcSMA(signedVol, 20);

    const OBV = new Array(n).fill(0);
    for (let i = 1; i < n; i++) {
      if (C[i] > C[i - 1]) OBV[i] = OBV[i - 1] + V[i];
      else if (C[i] < C[i - 1]) OBV[i] = OBV[i - 1] - V[i];
      else OBV[i] = OBV[i - 1];
    }

    const Eff = new Array(n).fill(0);
    const DirV = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const prevC = i > 0 ? C[i - 1] : O[i];
      Eff[i] = Math.max(Math.abs(C[i] - O[i]), Math.abs(C[i] - prevC)) / Math.max(V[i], 1);
      DirV[i] = C[i] > prevC ? V[i] : (C[i] < prevC ? -V[i] : 0);
    }

    const RawOF = new Array(n).fill(null);
    for (let i = 11; i < n; i++) {
      let num = 0, den = 0;
      for (let j = 0; j < 12; j++) {
        num += DirV[i - j] * Eff[i - j];
        den += Eff[i - j];
      }
      RawOF[i] = den > 0 ? (num / den) : 0;
    }

    const wof5 = calcWMA(RawOF, 5);
    const wof10 = calcWMA(RawOF, 10);
    const diffOF = C.map((_, i) => (isFiniteNum(wof5[i]) && isFiniteNum(wof10[i])) ? (2 * wof5[i] - wof10[i]) : null);
    const H_OF = calcWMA(diffOF, 3);
    const sdOF45 = calcSTDEV(H_OF, 45);
    const NormOF = H_OF.map((h, i) => (isFiniteNum(h) && isFiniteNum(sdOF45[i]) && sdOF45[i] > 0) ? (h / (sdOF45[i] * 2)) : null);

    const daysAboveHmaArr = new Array(n).fill(-1);
    for (let i = 1; i < n; i++) {
      if (isFiniteNum(HMA[i]) && C[i] > HMA[i]) {
        if (isFiniteNum(HMA[i - 1]) && C[i - 1] <= HMA[i - 1]) {
          daysAboveHmaArr[i] = 0;
        } else if (daysAboveHmaArr[i - 1] >= 0) {
          daysAboveHmaArr[i] = daysAboveHmaArr[i - 1] + 1;
        } else {
          daysAboveHmaArr[i] = 4;
        }
      } else {
        daysAboveHmaArr[i] = -1;
      }
    }

    const bars = candles.map((bar, i) => {
      const c1 = i > 0 && isFiniteNum(TEWMA[i]) && isFiniteNum(TEWMA[i - 1]) && TEWMA[i] > TEWMA[i - 1];
      const sqzExpand = i > 0 && isFiniteNum(BW_Pct[i]) && isFiniteNum(BW_Down[i]) && isFiniteNum(BW_Pct[i - 1]) && (BW_Pct[i] > BW_Down[i]) && (BW_Pct[i] > BW_Pct[i - 1]);
      const aboveMa50 = isFiniteNum(MA50[i]) && C[i] > MA50[i];
      const isBullCandle = C[i] > O[i];
      const volSurge = isFiniteNum(VMA20[i]) && V[i] > VMA20[i];
      const volMinSafe = isFiniteNum(VMA20[i]) && V[i] >= VMA20[i] * 0.8;
      const c2 = sqzExpand && aboveMa50 && isBullCandle && volSurge;

      const crossUpHma = daysAboveHmaArr[i] === 0;
      const aboveHma = isFiniteNum(HMA[i]) && C[i] > HMA[i];
      const nResOk = i > 0 && isFiniteNum(nRes20[i]) && isFiniteNum(nRes20[i - 1]) && ((nRes20[i] < 0 && nRes20[i] > nRes20[i - 1]) || nRes20[i] > 0);
      const obvOk = i > 0 && OBV[i] > OBV[i - 1];
      const c3 = crossUpHma && nResOk && obvOk;

      const ofPositive = isFiniteNum(NormOF[i]) && NormOF[i] > 0;
      const ofRising = i > 0 && isFiniteNum(NormOF[i]) && isFiniteNum(NormOF[i - 1]) && NormOF[i] > NormOF[i - 1];
      const c4 = ofPositive && ofRising && volMinSafe;

      return {
        ...bar,
        TEWMA: TEWMA[i], BB_Up: BB_Up[i], BB_Mid: BB_Mid[i], BB_Down: BB_Down[i],
        BW_Pct: BW_Pct[i], BW_Down: BW_Down[i], MA50: MA50[i], VMA20: VMA20[i],
        HMA: HMA[i], nRes: nRes20[i], OBV: OBV[i], NormOF: NormOF[i],
        c1, c2, c3, c4,
        sqzExpand, aboveMa50, isBullCandle, volSurge, volMinSafe,
        crossUpHma, aboveHma, daysAboveHma: daysAboveHmaArr[i], nResOk, obvOk,
        ofPositive, ofRising,
        passCount: (c1 ? 1 : 0) + (c2 ? 1 : 0) + (c3 ? 1 : 0) + (c4 ? 1 : 0)
      };
    });

    const last = bars[bars.length - 1];
    const prev = bars[bars.length - 2] || last;
    const gatePass = Boolean(last.c1);

    const hmaVal = isFiniteNum(last.HMA) ? last.HMA : last.close;
    const mid9Val = isFiniteNum(common.series.MID9[n - 1]) ? common.series.MID9[n - 1] : hmaVal;
    const swingL10 = Math.min(...L.slice(Math.max(0, n - 10)));
    const swingH15 = Math.max(...H.slice(Math.max(0, n - 15)));
    const isKR = isKoreanAsset(meta.symbol, meta.market, meta.currency);
    const roundP = (v) => isKR ? Math.round(v) : Number(Number(v).toFixed(2));

    // Bug 2 Fix: Stop-loss strictly below support/HMA (and -3.5% in fast rotation mode)
    const supportBase = Math.max(hmaVal, mid9Val);
    const rawStop = Math.max(Math.min(hmaVal * 0.985, swingL10 * 0.99), last.close * 0.93);
    const initialStopRaw = Math.min(rawStop, supportBase * 0.992, last.close * 0.992);
    const fastStopRaw = last.close * 0.965; // -3.5%
    const fastTargetRaw = last.close * 1.03; // +3.0%

    const swingSpan = Math.max(last.close - initialStopRaw, last.close * 0.025);
    const breakEvenTriggerRaw = last.close + swingSpan * 0.8;
    const shoulderPartialRaw = last.close + swingSpan * 1.6;
    const shoulderFullExitRaw = Math.max(hmaVal * 0.995, swingH15 - swingSpan * 1.1);

    const shoulderLevels = {
      initialStop: roundP(initialStopRaw),
      fastStop: roundP(fastStopRaw),
      fastTarget: roundP(fastTargetRaw),
      breakEvenTrigger: roundP(breakEvenTriggerRaw),
      shoulderPartialSell: roundP(shoulderPartialRaw),
      shoulderFullExit: roundP(shoulderFullExitRaw)
    };

    const ma20Val = last.BB_Mid || last.close;
    const disparity = (last.close / ma20Val) * 100;
    const sf20Now = common.gauges.sf20up.value;
    const divCount = common.divergence.count;
    const peakSafe = (disparity < 118) && (sf20Now < 92) && (divCount < 3);

    const volPts = last.c2 ? 25 : ((last.sqzExpand ? 9 : 0) + (last.aboveMa50 ? 9 : 0) + (last.volSurge ? 4 : 0));

    let entryPts = 0;
    let eventBadge = '⏳ HMA 돌파 대기';
    if (last.aboveHma) {
      const d = last.daysAboveHma;
      const flowConfirm = (last.nResOk && last.obvOk);
      if (d === 0) {
        entryPts = flowConfirm ? 30 : 22;
        eventBadge = '🔥 오늘 HMA 돌파';
      } else if (d >= 1 && d <= 3) {
        entryPts = flowConfirm ? 22 : 16;
        eventBadge = `⚡ 돌파 ${d}일차 · 추세초입`;
      } else {
        entryPts = flowConfirm ? 12 : 8;
        eventBadge = `📈 돌파 ${d}일차 · 보유영역`;
      }
    }

    const flowPts = last.c4 ? 25 : ((last.ofPositive && last.volMinSafe) ? 16 : (last.ofPositive ? 10 : (last.ofRising ? 6 : 0)));
    const patOverheatPts = !peakSafe ? 0 : (common.clouds.macd.isPurple && common.clouds.w7_healthy ? 20 : 14);

    const rawScore = Math.min(100, Math.round(volPts + entryPts + flowPts + patOverheatPts));
    const totalScore = (!gatePass || !defenseInfo.filter_ok) ? Math.min(rawScore, 45) : rawScore;

    const isTodayBreakout = Boolean(gatePass && defenseInfo.filter_ok && (last.crossUpHma || last.passCount >= 3));
    const isSupportPreEntry = Boolean(
      gatePass &&
      defenseInfo.filter_ok &&
      !isTodayBreakout &&
      totalScore >= 70 &&
      peakSafe &&
      common.gauges.netVol26.nRes > 0 &&
      sf20Now < 85 &&
      divCount <= 2
    );

    return {
      bars,
      last,
      prev,
      gatePass,
      corpsScores: { volatility: volPts, entry: entryPts, flow: flowPts, peak: patOverheatPts },
      totalScore,
      eventBadge,
      disparity,
      peakSafe,
      shoulderLevels,
      isTodayBreakout,
      isSupportPreEntry
    };
  }

  // =========================================================================
  // 6. ENGINE 02: [2호 정밀눌림목] (MID9->MA10 단독 돌파 + 안전잠금 70점↑ 선취매)
  // =========================================================================
  function analyzeEngine2PrimeSniper(candles, meta = {}, defenseInfo = { filter_ok: true, exclude_reasons: [] }, v5Common = null) {
    const n = candles.length;
    const isKR = isKoreanAsset(meta.symbol, meta.market, meta.currency);
    const cur = isKR ? 'KRW' : 'USD';
    const roundPrice = (v) => isKR ? Math.round(v) : Number(Number(v).toFixed(2));
    const fmtP = (v) => formatQuantPrice(v, meta.symbol, meta.market, meta.currency);

    const common = v5Common || computeV5CommonSignals(candles);
    const O = candles.map(d => d.open);
    const H = candles.map(d => d.high);
    const L = candles.map(d => d.low);
    const C = candles.map(d => d.close);
    const V = candles.map(d => d.volume);

    // F1: 26일 수급양수막대 (nRes > 0 & 비율 병기 — Bug 3 Fix)
    const nRes = common.series.nRes;
    const netVolPct = common.series.NetVol_26_pct;
    const f1Ok = nRes[n - 1] > 0;
    const f1Score = f1Ok ? 20 : (n >= 2 && nRes[n - 1] > nRes[n - 2] ? 8 : 0);
    const nResInt = Math.round(nRes[n - 1]);
    const pctStr = `${netVolPct[n - 1] >= 0 ? '+' : ''}${netVolPct[n - 1].toFixed(1)}%`;
    const f1Detail = f1Ok
      ? `매수 거래량 우세(nRes +${nResInt.toLocaleString()}주 / ${pctStr}) — 최근 26일간 양봉 매수 거래량이 음봉보다 많아 수급 에너지가 탄탄합니다.`
      : (n >= 2 && nRes[n - 1] > nRes[n - 2]
        ? `수급 개선 시도(nRes ${nResInt.toLocaleString()}주 / ${pctStr}) — 누적 매도 잔량이 남아있으나 전일 대비 비율이 개선 중입니다.`
        : `매도 거래량 우위(nRes ${nResInt.toLocaleString()}주 / ${pctStr}) — 최근 26일간 하락일 거래량이 많아 양수(+) 전환이 필요합니다.`);

    // F2: 중장기 정배열 (EMA50 > EMA100 & WMA60 > SMA60)
    const ema50 = calcEMA(C, 50);
    const ema100 = calcEMA(C, 100);
    const sma60 = calcSMA(C, 60);
    const wma60 = calcWMA(C, 60);
    const cEma = C.map((_, i) => isFiniteNum(ema50[i]) && isFiniteNum(ema100[i]) && ema50[i] > ema100[i]);
    const cWma = C.map((_, i) => isFiniteNum(wma60[i]) && isFiniteNum(sma60[i]) && wma60[i] > sma60[i]);
    const f2Ok = Boolean(cEma[n - 1] && cWma[n - 1]);
    const f2Score = (cEma[n - 1] ? 10 : 0) + (cWma[n - 1] ? 10 : 0);
    const f2Detail = f2Ok
      ? `중장기 상승 정배열 완성 — 50일선(${fmtP(ema50[n - 1])})이 100일선(${fmtP(ema100[n - 1])}) 위에 자리 잡아 큰 추세가 우상향 중입니다.`
      : ((cEma[n - 1] || cWma[n - 1])
        ? `이평선 배열 전환 과도기 — 단기 수급선이 고개를 들고 있으나 50일선(${fmtP(ema50[n - 1])})과 100일선(${fmtP(ema100[n - 1])})의 완전 정배열 안착이 필요합니다.`
        : `중장기 역배열/혼조 — 50일선(${fmtP(ema50[n - 1])})이 100일선(${fmtP(ema100[n - 1])}) 아래에 있어 큰 추세 전환 대기가 필요합니다.`);

    // F3: MID9 -> MA10 단독 돌파 (MA50 제외)
    const mid9 = common.series.MID9;
    const ma10 = calcSMA(C, 10);
    const cross10 = C.map((_, i) => i >= 10 && isFiniteNum(mid9[i - 1]) && isFiniteNum(ma10[i - 1]) && mid9[i - 1] <= ma10[i - 1] && mid9[i] > ma10[i]);
    const bullC = C.map((c, i) => c > O[i]);
    const f3Ok = Boolean(cross10[n - 1] && bullC[n - 1]);
    const f3Score = f3Ok ? 20 : ((isFiniteNum(mid9[n - 1]) && isFiniteNum(ma10[n - 1]) && mid9[n - 1] > ma10[n - 1] && bullC[n - 1]) ? 12 : (n >= 2 && isFiniteNum(mid9[n - 1]) && isFiniteNum(mid9[n - 2]) && mid9[n - 1] > mid9[n - 2] ? 5 : 0));
    const f3Detail = f3Ok
      ? `★ 결정적 눌림반등 방아쇠 발동! 9일 중심선(${fmtP(mid9[n - 1])})이 10일선(${fmtP(ma10[n - 1])})을 당일 양봉으로 상향 돌파(CrossUp)했습니다.`
      : (isFiniteNum(mid9[n - 1]) && isFiniteNum(ma10[n - 1]) && mid9[n - 1] > ma10[n - 1]
        ? `10일선(${fmtP(ma10[n - 1])}) 상회 순항 중 — 중심선(${fmtP(mid9[n - 1])})이 10일선 위에 올라타 있으나 오늘 처음 돌파하는 CrossUp 봉은 아닙니다.`
        : `10일선(${fmtP(ma10[n - 1])}) CrossUp 대기 — 중심선(${fmtP(mid9[n - 1])})이 10일선 아래에서 눌림을 다지는 지지선 선취매 탐색 구간입니다.`);

    // F4: ZLMA(20) 지지반등 (Bug 1 Fix: C > ZLMA(20) vs C < ZLMA(20) 정확 분기)
    const baseEma = calcEMA(C, 20);
    const diffZ = C.map((c, i) => isFiniteNum(baseEma[i]) ? (2.0 * c - baseEma[i]) : null);
    const zlma20 = calcEMA(diffZ, 20);
    const zAlign = C.map((_, i) => isFiniteNum(zlma20[i]) && isFiniteNum(baseEma[i]) && zlma20[i] > baseEma[i]);
    const zTouchBar = C.map((_, i) => i >= 1 && isFiniteNum(zlma20[i]) && isFiniteNum(zlma20[i - 1]) && ((L[i] <= zlma20[i] && C[i] > zlma20[i]) || (L[i - 1] <= zlma20[i - 1] && L[i] > zlma20[i])));
    const zTouchOk = zTouchBar.map((_, i) => Boolean(zTouchBar[i] || (i >= 1 && zTouchBar[i - 1]) || (i >= 2 && zTouchBar[i - 2])));
    const f4Ok = Boolean(zAlign[n - 1] && zTouchOk[n - 1]);
    const cAboveZlma = isFiniteNum(zlma20[n - 1]) && C[n - 1] > zlma20[n - 1];
    const f4Score = f4Ok ? 20 : ((zAlign[n - 1] && cAboveZlma) ? 12 : (cAboveZlma ? 8 : (zAlign[n - 1] ? 6 : 0)));

    let f4Detail = '';
    if (f4Ok) {
      const whenTxt = zTouchBar[n - 1] ? '당일 장중' : '최근 3거래일 내';
      f4Detail = `생명선 ZLMA(${fmtP(zlma20[n - 1])}) 눌림목 지지 확인! — ${whenTxt} 생명선 지지를 딛고 올라선 뒤 무지연 추세선 정렬이 유지되고 있습니다.`;
    } else if (cAboveZlma) {
      f4Detail = `생명선 위 순항/이격 중(눌림 대기) — 주가가 생명선 ZLMA(${fmtP(zlma20[n - 1])}) 위에서 강세를 이어가고 있으며, 최근 3거래일 내 생명선 터치(눌림목)는 아직 없습니다.`;
    } else {
      f4Detail = `생명선 하회/대기 — 주가가 단기 생명선 ZLMA(${fmtP(zlma20[n - 1])}) 아래에 위치해 있어 생명선 위로 안착하는 흐름이 먼저 필요합니다.`;
    }

    // F5: 거래량 · 강화 POWER_CANDLE · TRIX(12)
    const vma5 = calcSMA(V, 5);
    const volOk = C.map((_, i) => i >= 4 && (V[i] >= V[i - 1] || (isFiniteNum(vma5[i]) && V[i] >= vma5[i])));
    const pwrOk = C.map((_, i) => ((C[i] - O[i]) >= (H[i] - C[i])) && (C[i] > (H[i] + L[i]) / 2.0));
    const TR = common.series.TR;
    const trixOk = C.map((_, i) => i >= 12 && (TR[i] >= TR[i - 1] || TR[i] > 0));
    const f5Ok = Boolean(volOk[n - 1] && pwrOk[n - 1] && trixOk[n - 1]);
    const f5Score = (volOk[n - 1] ? 7 : 0) + (pwrOk[n - 1] ? 7 : 0) + (trixOk[n - 1] ? 6 : 0);

    const pwrTxt = pwrOk[n - 1]
      ? '강세 파워캔들(O·몸통>윗꼬리)'
      : (C[n - 1] > O[n - 1] ? '파워캔들 미달(X·윗꼬리 길어 매물저항)' : '파워캔들 미달(X·음봉 마감)');
    const f5Detail = `${volOk[n - 1] ? '거래량 유입(O)' : '거래량 부족(X)'} · ${pwrTxt} · ${trixOk[n - 1] ? 'TRIX(12) 양호(O)' : 'TRIX(12) 둔화(X)'}`;

    const filterOk = defenseInfo.filter_ok;
    const isExactTrigger = Boolean(f1Ok && f2Ok && f3Ok && f4Ok && f5Ok && cross10[n - 1] && filterOk);
    const rawScore = Math.round(f1Score + f2Score + f3Score + f4Score + f5Score);
    const totalScore = isExactTrigger ? Math.max(rawScore, 92) : (!filterOk ? Math.min(rawScore, 49) : Math.min(rawScore, 84));

    // 70점↑ 길목 안전잠금 필수: [중장기 정배열 AND nRes > 0 AND SF20up < 85 AND 5중 다이버전스 <= 2]
    const sf20Now = common.gauges.sf20up.value;
    const divCount = common.divergence.count;
    const preEntrySafetyLock = Boolean(f2Ok && f1Ok && sf20Now < 85 && divCount <= 2);
    const isSupportPreEntry = Boolean(filterOk && !isExactTrigger && totalScore >= 70 && preEntrySafetyLock);

    // Bug 2 Fix: Stop-Loss strictly below Support (ZLMA·MID9)
    const cLast = C[n - 1];
    const zlmaVal = isFiniteNum(zlma20[n - 1]) ? zlma20[n - 1] : cLast;
    const mid9Val = isFiniteNum(mid9[n - 1]) ? mid9[n - 1] : cLast;
    const swingL10 = Math.min(...L.slice(Math.max(0, n - 10)));

    const suppRaw = Math.max(zlmaVal, mid9Val);
    const candidateStop = Math.max(Math.min(zlmaVal * 0.985, swingL10 * 0.99), cLast * 0.93);
    const stopRaw = Math.min(candidateStop, suppRaw * 0.992, cLast * 0.992);
    const move = Math.max((cLast - stopRaw) * 2.0, cLast * 0.05);

    const keyPrices = {
      current: roundPrice(cLast),
      support: roundPrice(suppRaw),
      stop_loss: roundPrice(stopRaw),
      fast_stop: roundPrice(cLast * 0.965),   // -3.5%
      fast_target: roundPrice(cLast * 1.03),  // +3.0%
      target: roundPrice(cLast + move),
      overheat: roundPrice(cLast + move * 1.55)
    };

    const subFormulas = [
      { code: 'F1', name: '26일 수급양수막대 (nRes)', passed: f1Ok, score: f1Score, max: 20, detail: f1Detail },
      { code: 'F2', name: '중장기 정배열', passed: f2Ok, score: f2Score, max: 20, detail: f2Detail },
      { code: 'F3', name: 'MID9 → 10일선 단독돌파', passed: f3Ok, score: f3Score, max: 20, detail: f3Detail },
      { code: 'F4', name: 'ZLMA(20) 지지반등', passed: f4Ok, score: f4Score, max: 20, detail: f4Detail },
      { code: 'F5', name: '거래량 · 파워캔들 · TRIX(12)', passed: f5Ok, score: f5Score, max: 20, detail: f5Detail }
    ];

    const bars = candles.map((b, i) => ({
      ...b,
      ZLMA20: zlma20[i],
      MID9: mid9[i],
      EMA50: ema50[i],
      EMA100: ema100[i],
      isSniperTrigger: Boolean(
        nRes[i] > 0 &&
        cEma[i] && cWma[i] &&
        cross10[i] && bullC[i] &&
        zAlign[i] && zTouchOk[i] &&
        volOk[i] && pwrOk[i] && trixOk[i]
      )
    }));

    return {
      is_valid: true,
      currency: cur,
      is_exact_trigger: isExactTrigger,
      is_support_preentry: isSupportPreEntry,
      pre_entry_lock_ok: preEntrySafetyLock,
      total_score: totalScore,
      sub_formulas: subFormulas,
      passed_cnt: subFormulas.filter(x => x.passed).length,
      key_prices: keyPrices,
      risk_metrics: defenseInfo,
      bars
    };
  }

  // =========================================================================
  // 7. UNIFIED 3-ENGINE + WASH GATE + DIAGNOSTIC SCRIPT RUNNER
  // =========================================================================
  function analyzeStockV5(candles, meta = {}, options = {}) {
    const defense = evaluateDefenseFilter(candles, meta);
    const v5 = computeV5CommonSignals(candles, options);
    const e1 = analyzeEngine1BigFour(candles, meta, defense, v5);
    const e2 = analyzeEngine2PrimeSniper(candles, meta, defense, v5);
    const e3 = v5.engine3;

    const todayActiveEngines = [];
    if (e1.isTodayBreakout) todayActiveEngines.push('1호');
    if (e2.is_exact_trigger) todayActiveEngines.push('2호');
    if (e3.is_on) todayActiveEngines.push('3호');

    const isMulti2PlusToday = todayActiveEngines.length >= 2;
    const isE3PlusE2PreSynergy = Boolean(e3.is_on && e2.is_support_preentry);
    const isMultiCrossVerified = isMulti2PlusToday || isE3PlusE2PreSynergy;

    const anyTriggerOn = todayActiveEngines.length > 0;
    let diagnosis = {
      mode: anyTriggerOn ? 'TRIGGER_ON' : 'DOCTOR_OFF',
      badge: '',
      headline: '',
      body: '',
      severity: 'normal'
    };

    if (anyTriggerOn) {
      if (v5.washGate.isBlocked) {
        diagnosis = {
          mode: 'TRIGGER_ON',
          badge: `🚫 설거지 차단 (${v5.washGate.violations.join(' · ')})`,
          headline: `돌파 신호는 떴지만 설거지·고점 피로([${v5.washGate.violations.join(', ')}])가 감지되었습니다. 추격 매수를 피하세요.`,
          body: '3중 설거지 차단 게이트 위반 종목입니다. 구름대 및 내부 체력 회복 전까지 진입을 보류하세요.',
          severity: 'danger'
        };
      } else if (isMultiCrossVerified) {
        diagnosis = {
          mode: 'TRIGGER_ON',
          badge: '⚡ S급 다중 엔진 황금 타점',
          headline: '최상급 다중 엔진 황금 타점! 돌파·수급·추세가 한날에 겹쳤습니다.',
          body: '3중 설거지 게이트 위반 0건 + Macd 보라 구름대 통과. 주력 비중 및 분할 익절 전략이 유효합니다.',
          severity: 'gold'
        };
      } else if (e3.is_on) {
        diagnosis = {
          mode: 'TRIGGER_ON',
          badge: '⚡ S급 3호 초동 출발',
          headline: 'S급 초동 돌파 확정! 추세·수급·Macd 구름대 완벽 정렬 — +3% 회전 또는 20~30% 정찰 진입 적기입니다.',
          body: 'HULL UP3 합체판 7대 조건 ALL-PASS 및 설거지 차단 게이트 통과.',
          severity: 'gold'
        };
      } else if (e2.is_exact_trigger) {
        diagnosis = {
          mode: 'TRIGGER_ON',
          badge: '⚡ S급 2호 정밀눌림목',
          headline: 'S급 정밀눌림목 확정! 10일선 재돌파 + 수급 완벽 — 주력 70~80% 진입 자리입니다.',
          body: 'MID9→MA10 단독 돌파 + ZLMA(20) 지지반등 + 26일 수급 우세 확인.',
          severity: 'gold'
        };
      } else {
        diagnosis = {
          mode: 'TRIGGER_ON',
          badge: '⚡ S급 1호 4대장 돌파',
          headline: 'S급 추세 돌파 확정! 큰 숲(TEWMA) 상승 위 HMA 돌파 및 설거지 게이트 통과.',
          body: '4단계 어깨 손절·익절 라인을 준수하며 분할 진입하세요.',
          severity: 'gold'
        };
      }
    } else {
      const trixGreen = v5.clouds.trix.isGreen;
      const w7Healthy = v5.clouds.w7_healthy;
      const bodyCvdPos = v5.gauges.bodyCvd.isPositive;
      const negGauges = [
        v5.gauges.tsf.Tf < 0,
        !bodyCvdPos,
        v5.gauges.sf20up.value < 50,
        v5.gauges.txVal.value < 0
      ].filter(Boolean).length;

      if (!trixGreen && negGauges >= 3) {
        diagnosis = {
          mode: 'DOCTOR_OFF',
          badge: '🚨 5단계 · 추세 이탈',
          headline: '추세와 수급이 완전히 무너졌습니다. 보유 중이면 전량 정리, 신규 진입 절대 금지입니다.',
          body: 'TRIX 구름대 회색 전환 및 4대 계기판 3개 이상 음전환 상태입니다.',
          severity: 'danger'
        };
      } else if (v5.sellSignals.blueBar1 || v5.sellSignals.blueBar2) {
        diagnosis = {
          mode: 'DOCTOR_OFF',
          badge: v5.sellSignals.blueBar2 ? '🔴 4단계 · 전량 탈출 경보' : '🔵 4단계 · 1차 익절 경보',
          headline: '고점 매도 경보가 격발되었습니다! 규칙에 따라 수익을 즉시 확보(50% 분할 또는 전량 청산)하세요.',
          body: v5.sellSignals.blueBar2
            ? '2차 설거지/추세붕괴 파란막대 격발! 0초 딜레이 전량 탈출 구간입니다.'
            : '1차 고속 파란막대 출현! 스윙 1차 꼭지 분할 익절을 점검하세요.',
          severity: 'danger'
        };
      } else if ((!w7Healthy && v5.gauges.sf20up.value >= 60) || v5.clouds.macd.isEarlyWeak || v5.divergence.count >= 2) {
        diagnosis = {
          mode: 'DOCTOR_OFF',
          badge: '🟡 3단계 · 설거지·고점 경계',
          headline: '내부 체력이 식으며 설거지 위험이 커지고 있습니다. 신규 매수 금지, 분할 익절을 준비하세요.',
          body: `현재 상태: 7w ${v5.clouds.w7.toFixed(1)} vs ZLSMA ${v5.clouds.ZLSMA.toFixed(1)} · 다이버전스 ${v5.divergence.count}/5`,
          severity: 'warn'
        };
      } else {
        const lastIdx = candles.length - 1;
        const cNow = candles[lastIdx].close;
        const zlmaNow = e2.bars[lastIdx] ? e2.bars[lastIdx].ZLMA20 : null;
        const ema50Now = e2.bars[lastIdx] ? e2.bars[lastIdx].EMA50 : null;
        const ema100Now = e2.bars[lastIdx] ? e2.bars[lastIdx].EMA100 : null;
        const nearZlma = isFiniteNum(zlmaNow) && zlmaNow > 0 && (Math.abs(cNow - zlmaNow) / zlmaNow <= 0.035);
        const alignedUp = isFiniteNum(ema50Now) && isFiniteNum(ema100Now) && ema50Now > ema100Now;

        if (trixGreen && bodyCvdPos && (e2.is_support_preentry || nearZlma || v5.gauges.sf20up.value < 62)) {
          diagnosis = {
            mode: 'DOCTOR_OFF',
            badge: '👀 2단계 · 눌림목 대기',
            headline: '강세장 속 건강한 숨 고르기입니다. 정밀눌림목 신호 임박 구간이니 집중 관찰하세요.',
            body: 'TRIX 초록 구름대와 큰손 매집(Body_CVD 녹색)이 유지되며 생명선 ZLMA(20) 부근 눌림을 다지는 구간입니다.',
            severity: 'info'
          };
        } else if (alignedUp && v5.clouds.macd.isPurple && trixGreen && w7Healthy) {
          diagnosis = {
            mode: 'DOCTOR_OFF',
            badge: '🟢 1단계 · 상승 유지(홀딩)',
            headline: '상승 추세가 건강합니다. 보유 중이면 홀딩(짧은 모드는 +3% 익절 대기), 신규 진입은 다음 눌림을 기다리세요.',
            body: '중장기 정배열 + Macd 보라 구름대 + TRIX 초록 구름대 + 7w >= ZLSMA 4박자가 모두 건강합니다.',
            severity: 'good'
          };
        } else {
          diagnosis = {
            mode: 'DOCTOR_OFF',
            badge: '🟢 1단계 · 상승 유지(홀딩)',
            headline: '상승 추세가 건강합니다. 보유 중이면 홀딩(짧은 모드는 +3% 익절 대기), 신규 진입은 다음 눌림을 기다리세요.',
            body: '큰 추세 이탈이나 설거지 경보 없이 안정적인 흐름이 이어지고 있습니다.',
            severity: 'good'
          };
        }
      }
    }

    return {
      defense,
      v5,
      e1,
      e2,
      e3,
      multiCross: {
        todayActiveEngines,
        isMulti2PlusToday,
        isE3PlusE2PreSynergy,
        isMultiCrossVerified
      },
      diagnosis
    };
  }

  return {
    isKoreanAsset,
    formatQuantPrice,
    calcSMA,
    calcSTDEV,
    calcEMA,
    calcWMA,
    calcHULL,
    calcLinReg,
    calcParabolicSAR,
    evaluateDefenseFilter,
    computeV5CommonSignals,
    compute5FoldBearishDivergence,
    analyzeEngine1BigFour,
    analyzeEngine2PrimeSniper,
    analyzeStockV5
  };
}));
