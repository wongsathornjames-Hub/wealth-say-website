#!/usr/bin/env python3
"""
Wealth Say — Automated Global-6 Live Market Data Updater
Fetches verified market quotes for Global-6 assets (US Equities, AI & Tech,
China/HK, Spot Gold + Thai 96.5% Gold Bar, World Oil, Crypto) and macro metrics
(DXY, US10Y, VIX) using pure Python 3 standard library.

Optional GitHub Secrets (for upgraded real-time feeds):
  - TWELVE_DATA_API_KEY
  - FINNHUB_API_KEY
"""

from __future__ import annotations

import csv
import datetime as dt
import io
import json
import math
import os
import pathlib
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

ROOT_DIR = pathlib.Path(__file__).resolve().parent.parent
MARKET_JSON_PATH = ROOT_DIR / "assets" / "data" / "live-market.json"
A1_JSON_PATH = ROOT_DIR / "assets" / "data" / "live-a1.json"

BKK_TZ = dt.timezone(dt.timedelta(hours=7))
THAI_MONTHS = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
]

USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)


def log(msg: str) -> None:
    print(f"[ws-market-updater] {msg}", flush=True)


def http_get_text(url: str, timeout: int = 12, extra_headers: dict[str, str] | None = None) -> str | None:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/plain, */*",
    }
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status != 200:
                return None
            return resp.read().decode("utf-8", errors="replace")
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as exc:
        log(f"WARN fetch failed for {url.split('?')[0]}: {exc}")
        return None


def http_get_json(url: str, timeout: int = 12, extra_headers: dict[str, str] | None = None) -> Any | None:
    raw = http_get_text(url, timeout=timeout, extra_headers=extra_headers)
    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError as exc:
        log(f"WARN invalid JSON from {url.split('?')[0]}: {exc}")
        return None


def parse_float_loose(raw: Any) -> float | None:
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        f = float(raw)
        return f if math.isfinite(f) else None
    cleaned = re.sub(r"[^0-9.\-+]", "", str(raw).replace(",", ""))
    if not cleaned or cleaned in ("-", "+", ".", "-.", "+."):
        return None
    try:
        f = float(cleaned)
        return f if math.isfinite(f) else None
    except ValueError:
        return None


def format_signed_pct(pct: float) -> str:
    sign = "+" if pct >= 0 else ""
    return f"{sign}{pct:.2f}%"


def format_bkk_stamps(now_utc: dt.datetime) -> dict[str, str]:
    now_bkk = now_utc.astimezone(BKK_TZ)
    d = now_bkk.day
    m_th = THAI_MONTHS[now_bkk.month - 1]
    y = now_bkk.year
    hhmm = now_bkk.strftime("%H:%M")
    short_date = f"{d} {m_th} {y}"
    bkk_stamp = f"{short_date} · {hhmm} น."
    return {
        "updatedAtIso": now_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "updatedAtBkk": bkk_stamp,
        "dataDateLabel": f"ข้อมูล ณ {bkk_stamp}",
        "dataDateShort": short_date,
        "dataDateIso": now_bkk.strftime("%Y-%m-%d"),
    }


def fetch_cnbc_batch() -> dict[str, dict[str, float]]:
    """Fetch equities, indices, oil, gold, and macro quotes in one public CNBC batch call."""
    symbols = [
        ".SPX", ".NDX", ".DJI", "NVDA", ".HSI", ".SSEC",
        "@LCO.1", "@CL.1", "XAU=", "@GC.1", ".DXY", "US10Y", ".VIX",
    ]
    joined = urllib.parse.quote("|".join(symbols), safe="|.")
    url = (
        "https://quote.cnbc.com/quote-html-webservice/restQuote/symbolType/symbol"
        f"?symbols={joined}&requestMethod=itv&noform=1&partnerId=2&fund=1&exthrs=1&output=json&events=1"
    )
    data = http_get_json(url, timeout=15)
    if not isinstance(data, dict):
        return {}
    quotes = (data.get("FormattedQuoteResult") or {}).get("FormattedQuote") or []
    if isinstance(quotes, dict):
        quotes = [quotes]

    out: dict[str, dict[str, float]] = {}
    for item in quotes:
        if not isinstance(item, dict):
            continue
        sym = str(item.get("symbol") or "").strip()
        if not sym:
            continue
        price = parse_float_loose(item.get("last"))
        if price is None or price <= 0:
            continue
        pct = parse_float_loose(item.get("change_pct"))
        if pct is None or abs(pct) > 40.0:
            pct = 0.0
        out[sym] = {"price": price, "changePct": round(pct, 2)}
    if out:
        log(f"CNBC batch returned {len(out)} symbols: {', '.join(sorted(out.keys()))}")
    return out


def fetch_stooq_quote(stooq_sym: str) -> dict[str, float] | None:
    encoded = urllib.parse.quote(stooq_sym, safe="^.")
    url = f"https://stooq.com/q/l/?s={encoded}&f=sd2t2ohlcv&h&e=csv"
    text = http_get_text(url)
    if not text:
        return None
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        return None
    row = rows[0]
    price_f = parse_float_loose(row.get("Close"))
    if price_f is None or price_f <= 0:
        return None
    open_f = parse_float_loose(row.get("Open"))
    pct_f = 0.0
    if open_f is not None and open_f > 0:
        pct_f = ((price_f - open_f) / open_f) * 100.0
        if abs(pct_f) > 40.0:
            pct_f = 0.0
    return {"price": price_f, "changePct": round(pct_f, 2)}


def fetch_yahoo_quote(symbol: str) -> dict[str, float] | None:
    encoded = urllib.parse.quote(symbol, safe="")
    for host in ("query1.finance.yahoo.com", "query2.finance.yahoo.com"):
        url = f"https://{host}/v8/finance/chart/{encoded}?range=5d&interval=1d"
        data = http_get_json(url)
        if not isinstance(data, dict):
            continue
        results = (data.get("chart") or {}).get("result") or []
        if not results or not isinstance(results[0], dict):
            continue
        res = results[0]
        meta = res.get("meta") or {}
        price_f = parse_float_loose(meta.get("regularMarketPrice"))
        if price_f is None or price_f <= 0:
            continue

        pct_f = parse_float_loose(meta.get("regularMarketChangePercent"))
        if pct_f is None:
            prev_f = parse_float_loose(meta.get("previousClose"))
            if prev_f is None or prev_f <= 0:
                closes = (((res.get("indicators") or {}).get("quote") or [{}])[0].get("close") or [])
                valid_closes = [c for c in (parse_float_loose(x) for x in closes) if c is not None and c > 0]
                if len(valid_closes) >= 2:
                    if abs(price_f - valid_closes[-1]) / max(price_f, 1e-9) < 0.0005:
                        prev_f = valid_closes[-2]
                    else:
                        prev_f = valid_closes[-1]
                else:
                    prev_f = parse_float_loose(meta.get("chartPreviousClose"))
            if prev_f is not None and prev_f > 0:
                pct_f = ((price_f - prev_f) / prev_f) * 100.0

        if pct_f is None or not math.isfinite(pct_f) or abs(pct_f) > 40.0:
            pct_f = 0.0
        return {"price": price_f, "changePct": round(pct_f, 2)}
    return None


def fetch_twelvedata_quote(symbol: str, api_key: str) -> dict[str, float] | None:
    if not api_key:
        return None
    url = (
        f"https://api.twelvedata.com/quote?symbol={urllib.parse.quote(symbol)}"
        f"&apikey={urllib.parse.quote(api_key)}"
    )
    data = http_get_json(url)
    if not isinstance(data, dict) or data.get("status") == "error":
        return None
    price_f = parse_float_loose(data.get("close") or data.get("price"))
    if price_f is None or price_f <= 0:
        return None
    pct_f = parse_float_loose(data.get("percent_change"))
    if pct_f is None or abs(pct_f) > 40.0:
        pct_f = 0.0
    return {"price": price_f, "changePct": round(pct_f, 2)}


def fetch_finnhub_quote(symbol: str, api_key: str) -> dict[str, float] | None:
    if not api_key:
        return None
    url = (
        f"https://finnhub.io/api/v1/quote?symbol={urllib.parse.quote(symbol)}"
        f"&token={urllib.parse.quote(api_key)}"
    )
    data = http_get_json(url)
    if not isinstance(data, dict):
        return None
    price_f = parse_float_loose(data.get("c"))
    if price_f is None or price_f <= 0:
        return None
    pct_f = parse_float_loose(data.get("dp"))
    if pct_f is None or abs(pct_f) > 40.0:
        pct_f = 0.0
    return {"price": price_f, "changePct": round(pct_f, 2)}


def fetch_spot_gold(cnbc: dict[str, dict[str, float]], td_key: str, prev_price: float | None) -> dict[str, float] | None:
    # 1. Optional Twelve Data
    if td_key:
        q = fetch_twelvedata_quote("XAU/USD", td_key)
        if q and 1000.0 <= q["price"] <= 15000.0:
            return q

    # 2. CNBC Spot Gold (XAU=) or Gold Futures (@GC.1)
    for key in ("XAU=", "@GC.1"):
        cq = cnbc.get(key)
        if cq and 1000.0 <= cq["price"] <= 15000.0:
            return cq

    # 3. Public gold-api.com (no auth, cloud-friendly)
    ga = http_get_json("https://api.gold-api.com/price/XAU")
    if isinstance(ga, dict):
        px = parse_float_loose(ga.get("price"))
        if px is not None and 1000.0 <= px <= 15000.0:
            pct = 0.0
            if prev_price and prev_price > 0:
                pct = ((px - prev_price) / prev_price) * 100.0
                if abs(pct) > 15.0:
                    pct = 0.0
            return {"price": px, "changePct": round(pct, 2)}

    # 4. GoldPrice.org with Referer header
    gp = http_get_json(
        "https://data-asg.goldprice.org/dbXRates/USD",
        extra_headers={"Referer": "https://goldprice.org/", "Origin": "https://goldprice.org"},
    )
    if isinstance(gp, dict):
        items = gp.get("items") or []
        if items and isinstance(items[0], dict):
            px = parse_float_loose(items[0].get("xauPrice"))
            pc = parse_float_loose(items[0].get("pcXau"))
            if px is not None and 1000.0 <= px <= 15000.0:
                pct_f = pc if pc is not None and abs(pc) <= 20.0 else 0.0
                return {"price": px, "changePct": round(pct_f, 2)}

    # 5. Stooq / Yahoo fallback
    sq = fetch_stooq_quote("xauusd")
    if sq and 1000.0 <= sq["price"] <= 15000.0:
        return sq
    yq = fetch_yahoo_quote("GC=F")
    if yq and 1000.0 <= yq["price"] <= 15000.0:
        return yq
    return None


def parse_thai_number(raw: Any) -> int | None:
    if raw is None:
        return None
    s = str(raw).strip()
    is_neg = ("-" in s) or ("ลด" in s)
    cleaned = re.sub(r"[^\d.]", "", s)
    if not cleaned:
        return None
    try:
        val = int(round(float(cleaned)))
        return -val if is_neg and val > 0 else val
    except ValueError:
        return None


def fetch_thai_gold_bar() -> dict[str, Any] | None:
    # 1. Public Thai Gold JSON API
    data = http_get_json("https://api.chnwt.dev/thai-gold-api/latest")
    if isinstance(data, dict) and data.get("status") == "success":
        price_obj = (data.get("response") or {}).get("price") or {}
        bar = price_obj.get("gold_bar") or {}
        buy = parse_thai_number(bar.get("buy"))
        sell = parse_thai_number(bar.get("sell"))
        if buy and sell and 20000 <= buy <= 150000 and 20000 <= sell <= 150000 and sell >= buy:
            chg_obj = price_obj.get("change") or {}
            chg_raw = chg_obj.get("compare_yesterday") or chg_obj.get("compare_previous") or ""
            chg_num = parse_thai_number(chg_raw)
            if chg_num is None or chg_num == 0:
                chg_text = "(คงที่)"
                tone = "up"
            elif chg_num > 0:
                chg_text = f"(+{chg_num:,} บาท)"
                tone = "up"
            else:
                chg_text = f"({chg_num:,} บาท)"
                tone = "down"
            return {
                "buy": buy,
                "sell": sell,
                "changeText": chg_text,
                "tone": tone,
            }

    # 2. Fallback: Gold Traders Association HTML
    html = http_get_text("https://www.goldtraders.or.th/")
    if html:
        buy_m = re.search(r"lblBLBuy[^>]*>\s*([\d,]+\.\d{2}|[\d,]+)\s*<", html)
        sell_m = re.search(r"lblBLSell[^>]*>\s*([\d,]+\.\d{2}|[\d,]+)\s*<", html)
        buy = parse_thai_number(buy_m.group(1)) if buy_m else None
        sell = parse_thai_number(sell_m.group(1)) if sell_m else None
        if buy and sell and 20000 <= buy <= 150000 and 20000 <= sell <= 150000 and sell >= buy:
            return {
                "buy": buy,
                "sell": sell,
                "changeText": "(สมาคมค้าทองคำ)",
                "tone": "up",
            }
    return None


def fetch_crypto_quotes() -> dict[str, dict[str, float]]:
    out: dict[str, dict[str, float]] = {}

    # 1. CoinGecko Simple Price
    cg = http_get_json(
        "https://api.coingecko.com/api/v3/simple/price"
        "?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true"
    )
    if isinstance(cg, dict):
        btc = cg.get("bitcoin") or {}
        eth = cg.get("ethereum") or {}
        btc_px = parse_float_loose(btc.get("usd"))
        eth_px = parse_float_loose(eth.get("usd"))
        if btc_px and btc_px > 1000:
            pct = parse_float_loose(btc.get("usd_24h_change")) or 0.0
            out["btc"] = {"price": btc_px, "changePct": round(pct, 2)}
        if eth_px and eth_px > 100:
            pct = parse_float_loose(eth.get("usd_24h_change")) or 0.0
            out["eth"] = {"price": eth_px, "changePct": round(pct, 2)}
    if "btc" in out and "eth" in out:
        return out

    # 2. Kraken Public Ticker (globally accessible)
    kr = http_get_json("https://api.kraken.com/0/public/Ticker?pair=XBTUSD,ETHUSD")
    if isinstance(kr, dict) and isinstance(kr.get("result"), dict):
        res = kr["result"]
        for tid, keys in (("btc", ("XXBTZUSD", "XBTUSD")), ("eth", ("XETHZUSD", "ETHUSD"))):
            if tid in out:
                continue
            pair_obj = next((res[k] for k in keys if k in res), None)
            if not isinstance(pair_obj, dict):
                continue
            last_arr = pair_obj.get("c") or []
            px = parse_float_loose(last_arr[0]) if last_arr else None
            open_px = parse_float_loose(pair_obj.get("o"))
            if px and px > 0:
                pct = ((px - open_px) / open_px) * 100.0 if (open_px and open_px > 0) else 0.0
                out[tid] = {"price": px, "changePct": round(pct, 2)}
    if "btc" in out and "eth" in out:
        return out

    # 3. Binance Global / Binance US fallback
    for base in ("https://api.binance.com", "https://api.binance.us"):
        if "btc" in out and "eth" in out:
            break
        for tid, sym in (("btc", "BTCUSDT"), ("eth", "ETHUSDT")):
            if tid in out:
                continue
            bd = http_get_json(f"{base}/api/v3/ticker/24hr?symbol={sym}")
            if isinstance(bd, dict):
                px = parse_float_loose(bd.get("lastPrice"))
                if px and px > 0:
                    pct = parse_float_loose(bd.get("priceChangePercent")) or 0.0
                    out[tid] = {"price": px, "changePct": round(pct, 2)}
    return out


def format_ticker_value(tid: str, price: float) -> str:
    if tid in ("sp500", "ndx", "dow", "hsi", "ssec"):
        return f"{price:,.2f}"
    if tid == "nvda":
        return f"${price:,.2f}"
    if tid == "xauusd":
        return f"${price:,.2f}/oz"
    if tid in ("brent", "wti"):
        return f"${price:,.2f}/bbl"
    if tid == "btc":
        return f"${round(price):,}"
    if tid == "eth":
        return f"${price:,.2f}"
    return f"{price:,.2f}"


def write_json_atomic(path: pathlib.Path, payload: dict[str, Any]) -> None:
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    with tmp_path.open("w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    tmp_path.replace(path)


def main() -> int:
    if not MARKET_JSON_PATH.exists():
        log(f"ERROR missing {MARKET_JSON_PATH}")
        return 1

    market_doc = json.loads(MARKET_JSON_PATH.read_text(encoding="utf-8"))
    tickers_by_id = {row["id"]: row for row in market_doc.get("tickers", []) if "id" in row}
    macro = market_doc.setdefault("macroSnapshot", {})

    td_key = os.environ.get("TWELVE_DATA_API_KEY", "").strip()
    fh_key = os.environ.get("FINNHUB_API_KEY", "").strip()
    now_utc = dt.datetime.now(dt.timezone.utc)
    stamps = format_bkk_stamps(now_utc)
    updated_ids: list[str] = []

    def apply_quote(tid: str, quote: dict[str, float] | None, min_v: float, max_v: float) -> None:
        if not quote or tid not in tickers_by_id:
            return
        px = float(quote["price"])
        if not (min_v <= px <= max_v):
            log(f"WARN rejected out-of-range price for {tid}: {px}")
            return
        pct = float(quote["changePct"])
        row = tickers_by_id[tid]
        row["price"] = round(px, 2)
        row["valueText"] = format_ticker_value(tid, px)
        row["changePct"] = round(pct, 2)
        row["changeText"] = format_signed_pct(pct)
        row["tone"] = "down" if pct < 0 else "up"
        row["note"] = f"อัปเดต {stamps['updatedAtBkk']}"
        updated_ids.append(tid)

    # Single-call CNBC batch for global indices, NVDA, oil, gold, macro
    cnbc = fetch_cnbc_batch()

    # 1. Global equities & oil
    # (tid, cnbc_sym, stooq_sym, yahoo_sym, fh_sym, td_sym, min_v, max_v)
    equity_specs = [
        ("sp500", ".SPX", "^spx", "^GSPC", None, None, 1000.0, 25000.0),
        ("ndx", ".NDX", "^ndx", "^NDX", None, None, 3000.0, 80000.0),
        ("dow", ".DJI", "^dji", "^DJI", None, None, 10000.0, 120000.0),
        ("nvda", "NVDA", "nvda.us", "NVDA", "NVDA", "NVDA", 10.0, 2000.0),
        ("hsi", ".HSI", "^hsi", "^HSI", None, None, 5000.0, 60000.0),
        ("ssec", ".SSEC", "^shc", "000001.SS", None, None, 1000.0, 15000.0),
        ("brent", "@LCO.1", "cb.f", "BZ=F", None, None, 20.0, 300.0),
        ("wti", "@CL.1", "cl.f", "CL=F", None, None, 15.0, 300.0),
    ]
    for tid, cnbc_sym, stooq_sym, y_sym, fh_sym, td_sym, min_v, max_v in equity_specs:
        q = None
        if fh_sym and fh_key:
            q = fetch_finnhub_quote(fh_sym, fh_key)
        if not q and td_sym and td_key:
            q = fetch_twelvedata_quote(td_sym, td_key)
        if not q and cnbc_sym in cnbc:
            q = cnbc[cnbc_sym]
        if not q and stooq_sym:
            q = fetch_stooq_quote(stooq_sym)
        if not q:
            q = fetch_yahoo_quote(y_sym)
        apply_quote(tid, q, min_v, max_v)

    # 2. Spot Gold (XAUUSD)
    prev_xau = parse_float_loose((tickers_by_id.get("xauusd") or {}).get("price"))
    xau_q = fetch_spot_gold(cnbc, td_key, prev_xau)
    apply_quote("xauusd", xau_q, 1000.0, 15000.0)

    # 3. Thai 96.5% Gold Bar
    th_gold = fetch_thai_gold_bar()
    if th_gold and "thgold" in tickers_by_id:
        row = tickers_by_id["thgold"]
        buy = th_gold["buy"]
        sell = th_gold["sell"]
        row["price"] = sell
        row["buyPrice"] = buy
        row["sellPrice"] = sell
        row["valueText"] = f"{buy:,} / {sell:,} บาท"
        row["changeText"] = th_gold["changeText"]
        row["tone"] = th_gold["tone"]
        row["note"] = f"อัปเดต {stamps['updatedAtBkk']} · สมาคมค้าทองคำ"
        updated_ids.append("thgold")

        if "xauusd" in tickers_by_id:
            tickers_by_id["xauusd"]["thGoldBar"] = (
                f"ทองแท่ง 96.5% {buy:,} / {sell:,} บาท {th_gold['changeText']}"
            )

    # 4. Crypto (BTC / ETH)
    crypto_map = fetch_crypto_quotes()
    apply_quote("btc", crypto_map.get("btc"), 5000.0, 500000.0)
    apply_quote("eth", crypto_map.get("eth"), 100.0, 50000.0)

    # 5. Macro indicators (DXY, US10Y, VIX)
    dxy_q = cnbc.get(".DXY") or fetch_stooq_quote("dx.f") or fetch_yahoo_quote("DX-Y.NYB")
    if dxy_q and 70.0 <= dxy_q["price"] <= 140.0:
        macro["dxy"] = f"{dxy_q['price']:.2f}"
        updated_ids.append("dxy")

    us10y_q = cnbc.get("US10Y") or fetch_stooq_quote("10usy.b") or fetch_yahoo_quote("^TNX")
    if us10y_q:
        yld = us10y_q["price"]
        if yld > 20.0:
            yld /= 10.0
        if 0.5 <= yld <= 15.0:
            macro["us10y"] = f"{yld:.2f}%"
            updated_ids.append("us10y")

    vix_q = cnbc.get(".VIX") or fetch_stooq_quote("vi.f") or fetch_yahoo_quote("^VIX")
    if vix_q and 5.0 <= vix_q["price"] <= 120.0:
        macro["vix"] = f"{vix_q['price']:.2f}"
        updated_ids.append("vix")

    # Never fabricate derivatives pending label
    macro["derivativesPendingLabel"] = "รออัปเดตข้อมูลอนุพันธ์"

    if not updated_ids:
        log("No live feeds reachable in this environment; keeping existing verified snapshot unchanged.")
        return 0

    market_doc["updatedAtIso"] = stamps["updatedAtIso"]
    market_doc["updatedAtBkk"] = stamps["updatedAtBkk"]
    market_doc["dataDateLabel"] = stamps["dataDateLabel"]
    market_doc["dataDateShort"] = stamps["dataDateShort"]
    market_doc["dataDateIso"] = stamps["dataDateIso"]
    macro["asOf"] = stamps["updatedAtBkk"]

    write_json_atomic(MARKET_JSON_PATH, market_doc)
    log(f"Updated {len(updated_ids)}/15 feeds ({', '.join(updated_ids)}) -> {MARKET_JSON_PATH.name}")

    # Sync updated DXY / US10Y / VIX into live-a1.json quantGlossary cleanly
    if A1_JSON_PATH.exists():
        a1_doc = json.loads(A1_JSON_PATH.read_text(encoding="utf-8"))
        changed_a1 = False
        for item in a1_doc.get("quantGlossary", []):
            gid = item.get("id")
            if gid == "dxy" and macro.get("dxy") and item.get("valueText") != macro["dxy"]:
                item["valueText"] = str(macro["dxy"])
                changed_a1 = True
            elif gid == "us10y" and macro.get("us10y") and item.get("valueText") != macro["us10y"]:
                item["valueText"] = str(macro["us10y"])
                changed_a1 = True
            elif gid == "vix" and macro.get("vix") and item.get("valueText") != macro["vix"]:
                item["valueText"] = str(macro["vix"])
                changed_a1 = True
            elif gid == "oi":
                item["valueText"] = "รออัปเดตข้อมูลอนุพันธ์"
        if changed_a1:
            a1_doc["updatedAtIso"] = stamps["updatedAtIso"]
            write_json_atomic(A1_JSON_PATH, a1_doc)
            log(f"Synced live macro metrics into {A1_JSON_PATH.name}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
