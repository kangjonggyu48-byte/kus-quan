import numpy as np
import pandas as pd


def wavg(series: pd.Series, length: int) -> pd.Series:
    length = int(length)
    weights = np.arange(1, length + 1, dtype=float)
    weights /= weights.sum()
    vals = series.to_numpy(dtype=float)
    res = np.full_like(vals, np.nan)
    if len(vals) >= length:
        res[length - 1:] = np.convolve(vals, weights[::-1], mode='valid')
    return pd.Series(res, index=series.index)


def calc_commander1_tewma(close: pd.Series, length: int = 50, multi: float = 1.75):
    close = close.dropna().astype(float)
    len1 = int(length)           # 50
    len2 = int(length * multi)   # 50 * 1.75 = 87.5 -> 87 (키움 정수 변환 기준)

    if len(close) < len2 + 20:
        return False, 0, pd.Series(dtype=float)

    # 단기 TEWMA1 (50)
    wma1 = wavg(close, len1)
    ema1_1 = wma1.ewm(span=len1, adjust=False).mean()
    ema1_2 = ema1_1.ewm(span=len1, adjust=False).mean()
    ema1_3 = ema1_2.ewm(span=len1, adjust=False).mean()
    tewma1 = 3 * ema1_1 - 3 * ema1_2 + ema1_3

    # 장기 TEWMA2 (87)
    wma2 = wavg(close, len2)
    ema2_1 = wma2.ewm(span=len2, adjust=False).mean()
    ema2_2 = ema2_1.ewm(span=len2, adjust=False).mean()
    ema2_3 = ema2_2.ewm(span=len2, adjust=False).mean()
    tewma2 = 3 * ema2_1 - 3 * ema2_2 + ema2_3

    # 하이브리드 TEWMA 최종선
    tewma = (tewma1 + tewma2) / 2.0

    curr_val = tewma.iloc[-1]
    prev_val = tewma.iloc[-2]
    if pd.isna(curr_val) or pd.isna(prev_val):
        return False, 0, tewma

    cond1 = bool(curr_val > prev_val)
    score1 = 25 if cond1 else 0
    return cond1, score1, tewma
