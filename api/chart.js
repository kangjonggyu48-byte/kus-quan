// Vercel Serverless Function: /api/chart (v5.0)
// 한·미 전 종목 실제 일봉 OHLCV (최소 280~500거래일 확보: 7w/ZLSMA 120일 정규화 및 50일 이중 선형회귀 연산 안정화)

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchYahooChart(symbol, range = '2y') {
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  const effectiveRange = ['2y', '5y', 'max'].includes(range) ? range : '2y';
  let lastErr = null;

  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=${encodeURIComponent(effectiveRange)}&includePrePost=false`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent': UA,
          'Accept': 'application/json'
        }
      });
      if (!resp.ok) {
        lastErr = new Error(`Yahoo HTTP ${resp.status}`);
        continue;
      }
      const json = await resp.json();
      const result = json && json.chart && json.chart.result && json.chart.result[0];
      if (!result || !Array.isArray(result.timestamp) || !result.indicators || !result.indicators.quote) {
        lastErr = new Error('Empty Yahoo chart result');
        continue;
      }

      const meta = result.meta || {};
      const timestamps = result.timestamp;
      const quote = result.indicators.quote[0] || {};
      const opens = quote.open || [];
      const highs = quote.high || [];
      const lows = quote.low || [];
      const closes = quote.close || [];
      const volumes = quote.volume || [];

      const isKR = symbol.endsWith('.KS') || symbol.endsWith('.KQ');
      const offsetMs = isKR ? 9 * 3600 * 1000 : -4 * 3600 * 1000;

      const candles = [];
      for (let i = 0; i < timestamps.length; i++) {
        const c = closes[i];
        const o = opens[i];
        const h = highs[i];
        const l = lows[i];
        const v = volumes[i];
        if (c == null || o == null || h == null || l == null || Number.isNaN(c)) continue;

        const dt = new Date(timestamps[i] * 1000);
        const localDt = new Date(dt.getTime() + offsetMs);
        const dateStr = localDt.toISOString().slice(0, 10);

        const bar = {
          date: dateStr,
          open: Number(o),
          high: Number(h),
          low: Number(l),
          close: Number(c),
          volume: Number(v || 0)
        };

        if (candles.length > 0 && candles[candles.length - 1].date === dateStr) {
          const prev = candles[candles.length - 1];
          prev.high = Math.max(prev.high, bar.high);
          prev.low = Math.min(prev.low, bar.low);
          prev.close = bar.close;
          prev.volume = Math.max(prev.volume, bar.volume);
        } else {
          candles.push(bar);
        }
      }

      if (candles.length < 120) {
        lastErr = new Error(`Insufficient candle history (${candles.length} bars)`);
        continue;
      }

      const livePrice = Number(meta.regularMarketPrice);
      if (!Number.isNaN(livePrice) && livePrice > 0) {
        const lastBar = candles[candles.length - 1];
        const marketTs = Number(meta.regularMarketTime);
        const liveDateStr = (!Number.isNaN(marketTs) && marketTs > 0)
          ? new Date(marketTs * 1000 + offsetMs).toISOString().slice(0, 10)
          : lastBar.date;

        if (liveDateStr > lastBar.date) {
          candles.push({
            date: liveDateStr,
            open: Number(meta.regularMarketOpen || livePrice),
            high: Number(meta.regularMarketDayHigh || livePrice),
            low: Number(meta.regularMarketDayLow || livePrice),
            close: livePrice,
            volume: Number(meta.regularMarketVolume || 0)
          });
        } else {
          lastBar.close = livePrice;
          if (meta.regularMarketDayHigh && Number(meta.regularMarketDayHigh) > 0) {
            lastBar.high = Math.max(lastBar.high, Number(meta.regularMarketDayHigh));
          }
          if (meta.regularMarketDayLow && Number(meta.regularMarketDayLow) > 0) {
            lastBar.low = Math.min(lastBar.low, Number(meta.regularMarketDayLow));
          }
          if (meta.regularMarketVolume && Number(meta.regularMarketVolume) > 0) {
            lastBar.volume = Math.max(lastBar.volume, Number(meta.regularMarketVolume));
          }
        }
      }

      const lastBar = candles[candles.length - 1];
      const prevBar = candles.length >= 2 ? candles[candles.length - 2] : lastBar;
      const prevClose = prevBar.close;
      const price = lastBar.close;
      const change = price - prevClose;
      const changePct = prevClose ? (change / prevClose) * 100 : 0;
      const displayCode = isKR ? symbol.split('.')[0] : symbol;

      return {
        ok: true,
        symbol,
        displayCode,
        name: meta.shortName || meta.longName || displayCode,
        market: meta.fullExchangeName || meta.exchangeName || (isKR ? (symbol.endsWith('.KQ') ? 'KOSDAQ' : 'KOSPI') : 'US'),
        currency: meta.currency || (isKR ? 'KRW' : 'USD'),
        price,
        prevClose,
        change,
        changePct,
        barCount: candles.length,
        hasMinBars: candles.length >= 280,
        updatedAt: new Date().toISOString(),
        source: `YAHOO_LIVE_${candles.length}B`,
        candles
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Yahoo chart fetch failed');
}

async function fetchNaverKRChart(code) {
  const url = `https://fchart.stock.naver.com/sise.nhn?symbol=${encodeURIComponent(code)}&timeframe=day&count=520&requestType=0`;
  const resp = await fetch(url, {
    headers: { 'User-Agent': UA, 'Referer': 'https://finance.naver.com/' }
  });
  if (!resp.ok) throw new Error(`Naver fchart HTTP ${resp.status}`);
  const xmlText = await resp.text();

  const itemRegex = /<item data="([^"]+)"\s*\/>/g;
  const candles = [];
  let match;
  while ((match = itemRegex.exec(xmlText)) !== null) {
    const parts = match[1].split('|');
    if (parts.length < 6) continue;
    const rawDate = parts[0].trim();
    const dateStr = rawDate.length === 8
      ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
      : rawDate;
    const open = Number(parts[1]);
    const high = Number(parts[2]);
    const low = Number(parts[3]);
    const close = Number(parts[4]);
    const volume = Number(parts[5]);
    if (!Number.isNaN(close) && close > 0) {
      candles.push({ date: dateStr, open, high, low, close, volume });
    }
  }

  if (candles.length < 120) {
    throw new Error('Naver fchart returned insufficient candles');
  }

  const nameMatch = xmlText.match(/name="([^"]+)"/);
  const stockName = nameMatch ? nameMatch[1] : code;

  const lastBar = candles[candles.length - 1];
  const prevBar = candles.length >= 2 ? candles[candles.length - 2] : lastBar;
  const price = lastBar.close;
  const prevClose = prevBar.close;
  const change = price - prevClose;
  const changePct = prevClose ? (change / prevClose) * 100 : 0;

  return {
    ok: true,
    symbol: `${code}.KS`,
    displayCode: code,
    name: stockName,
    market: 'KRX',
    currency: 'KRW',
    price,
    prevClose,
    change,
    changePct,
    barCount: candles.length,
    hasMinBars: candles.length >= 280,
    updatedAt: new Date().toISOString(),
    source: `NAVER_LIVE_${candles.length}B`,
    candles
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawSymbol = String((req.query && req.query.symbol) || '').trim().toUpperCase();
  const customName = String((req.query && req.query.name) || '').trim();
  const range = String((req.query && req.query.range) || '2y').trim();

  if (!rawSymbol) {
    return res.status(400).json({ ok: false, error: 'Missing symbol parameter' });
  }

  const candidates = [];
  if (/^\d{6}$/.test(rawSymbol)) {
    candidates.push(`${rawSymbol}.KS`, `${rawSymbol}.KQ`);
  } else {
    candidates.push(rawSymbol);
    if (rawSymbol.endsWith('.KS')) candidates.push(rawSymbol.replace('.KS', '.KQ'));
    if (rawSymbol.endsWith('.KQ')) candidates.push(rawSymbol.replace('.KQ', '.KS'));
  }

  let payload = null;
  let lastError = null;

  for (const sym of candidates) {
    try {
      payload = await fetchYahooChart(sym, range);
      if (payload && payload.ok) break;
    } catch (e) {
      lastError = e;
    }
  }

  if (!payload) {
    const krCodeMatch = rawSymbol.match(/^(\d{6})(?:\.K[SQ])?$/);
    if (krCodeMatch) {
      try {
        payload = await fetchNaverKRChart(krCodeMatch[1]);
      } catch (e) {
        lastError = e;
      }
    }
  }

  if (!payload) {
    return res.status(502).json({
      ok: false,
      symbol: rawSymbol,
      error: (lastError && lastError.message) || 'Failed to fetch live chart data'
    });
  }

  if (customName) {
    payload.name = customName;
  }

  return res.status(200).json(payload);
};
