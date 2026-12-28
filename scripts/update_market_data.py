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


def is_valid_number(val: Any) -> bool:
    try:
        num = float(val)
        return math.isfinite(num)
    except (TypeError, ValueError):
        return False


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
        price = meta.get("regularMarketPrice")
        if not is_valid_number(price) or float(price) <= 0:
            continue
        price_f = float(price)

        pct_f: float | None = None
        if is_valid_number(meta.get("regularMarketChangePercent")):
            pct_f = float(meta["regularMarketChangePercent"])
        else:
            prev_close = meta.get("previousClose")
            if not is_valid_number(prev_close) or float(prev_close) <= 0:
                closes = (
                    ((res.get("indicators") or {}).get("quote") or [{}])[0].get("close") or []
                )
                valid_closes = [float(c) for c in closes if is_valid_number(c) and float(c) > 0]
                if len(valid_closes) >= 2:
                    if abs(price_f - valid_closes[-1]) / max(price_f, 1e-9) < 0.0005:
                        prev_close = valid_closes[-2]
                    else:
                        prev_close = valid_closes[-1]
                else:
                    prev_close = meta.get("chartPreviousClose")

            if is_valid_number(prev_close) and float(prev_close) > 0:
                prev_f = float(prev_close)
                pct_f = ((price_f - prev_f) / prev_f) * 100.0

        if pct_f is None or not math.isfinite(pct_f) or abs(pct_f) > 40.0:
            pct_f = 0.0
        return {"price": price_f, "changePct": round(pct_f, 2)}
    return None


def fetch_stooq_quote(stooq_sym: str) -> dict[str, float] | None:
    url = f"https://stooq.com/q/l/?s={urllib.parse.quote(stooq_sym)}&f=sd2t2ohlcv&h&e=csv"
    text = http_get_text(url)
    if not text:
        return None
    rows = list(csv.DictReader(io.StringIO(text)))
    if not rows:
        return None
    row = rows[0]
    close_raw = row.get("Close")
    open_raw = row.get("Open")
    if not is_valid_number(close_raw) or float(close_raw) <= 0:
        return None
    price_f = float(close_raw)
    pct_f = 0.0
    if is_valid_number(open_raw) and float(open_raw) > 0:
        open_f = float(open_raw)
        pct_f = ((price_f - open_f) / open_f) * 100.0
        if abs(pct_f) > 40.0:
            pct_f = 0.0
    return {"price": price_f, "changePct": round(pct_f, 2)}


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
    price = data.get("close") or data.get("price")
    pct = data.get("percent_change")
    if not is_valid_number(price) or float(price) <= 0:
        return None
    pct_f = float(pct) if is_valid_number(pct) and abs(float(pct)) <= 40.0 else 0.0
    return {"price": float(price), "changePct": round(pct_f, 2)}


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
    price = data.get("c")
    pct = data.get("dp")
    if not is_valid_number(price) or float(price) <= 0:
        return None
    pct_f = float(pct) if is_valid_number(pct) and abs(float(pct)) <= 40.0 else 0.0
    return {"price": float(price), "changePct": round(pct_f, 2)}


def fetch_spot_gold(td_key: str) -> dict[str, float] | None:
    # 1. Optional Twelve Data
    if td_key:
        q = fetch_twelvedata_quote("XAU/USD", td_key)
        if q and 1000.0 <= q["price"] <= 15000.0:
            return q

    # 2. Public GoldPrice.org feed
    gp = http_get_json("https://data-asg.goldprice.org/dbXRates/USD")
    if isinstance(gp, dict):
        items = gp.get("items") or []
        if items and isinstance(items[0], dict):
            px = items[0].get("xauPrice")
            pc = items[0].get("pcXau")
            if is_valid_number(px) and 1000.0 <= float(px) <= 15000.0:
                pct_f = float(pc) if is_valid_number(pc) and abs(float(pc)) <= 20.0 else 0.0
                return {"price": float(px), "changePct": round(pct_f, 2)}

    # 3. Yahoo Gold Futures fallback
    yq = fetch_yahoo_quote("GC=F")
    if yq and 1000.0 <= yq["price"] <= 15000.0:
        return yq
    return None


def parse_thai_number(raw: Any) -> int | None:
    if raw is None:
        return None
    cleaned = re.sub(r"[^\d.\-]", "", str(raw))
    if not cleaned:
        return None
    try:
        val = int(round(float(cleaned)))
        return val
    except ValueError:
        return None


def fetch_thai_gold_bar() -> dict[str, Any] | None:
    # 1. Public Thai Gold JSON API
    data = http_get_json("https://api.chnwt.dev/thai-gold-api/latest")
    if isinstance(data, dict) and data.get("status") == "success":
        price_obj = ((data.get("response") or {}).get("price") or {})
        bar = price_obj.get("gold_bar") or {}
        buy = parse_thai_number(bar.get("buy"))
        sell = parse_thai_number(bar.get("sell"))
        if buy and sell and 20000 <= buy <= 150000 and 20000 <= sell <= 150000 and sell >= buy:
            chg_obj = price_obj.get("change") or {}
            chg_raw = chg_obj.get("compare_yesterday") or chg_obj.get("compare_previous") or ""
            chg_num = parse_thai_number(chg_raw)
            if chg_num is None:
                chg_text = "(คงที่)"
                tone = "up"
            elif chg_num == 0:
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

    # 1. CoinGecko Simple Price (works globally incl. US GitHub Actions runners)
    cg = http_get_json(
        "https://api.coingecko.com/api/v3/simple/price"
        "?ids=bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true"
    )
    if isinstance(cg, dict):
        btc = cg.get("bitcoin") or {}
        eth = cg.get("ethereum") or {}
        if is_valid_number(btc.get("usd")) and float(btc["usd"]) > 1000:
            pct = float(btc.get("usd_24h_change") or 0.0)
            out["btc"] = {"price": float(btc["usd"]), "changePct": round(pct, 2)}
        if is_valid_number(eth.get("usd")) and float(eth["usd"]) > 100:
            pct = float(eth.get("usd_24h_change") or 0.0)
            out["eth"] = {"price": float(eth["usd"]), "changePct": round(pct, 2)}
    if "btc" in out and "eth" in out:
        return out

    # 2. Kraken Public Ticker (globally accessible, reliable from US runners)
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
            open_px = pair_obj.get("o")
            if last_arr and is_valid_number(last_arr[0]) and float(last_arr[0]) > 0:
                px = float(last_arr[0])
                pct = 0.0
                if is_valid_number(open_px) and float(open_px) > 0:
                    pct = ((px - float(open_px)) / float(open_px)) * 100.0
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
            if isinstance(bd, dict) and is_valid_number(bd.get("lastPrice")) and float(bd["lastPrice"]) > 0:
                px = float(bd["lastPrice"])
                pct = float(bd["priceChangePercent"]) if is_valid_number(bd.get("priceChangePercent")) else 0.0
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

    def apply_quote(tid: str, quote: dict[str, float] | None, note_suffix: str = "") -> None:
        if not quote or tid not in tickers_by_id:
            return
        px = float(quote["price"])
        pct = float(quote["changePct"])
        row = tickers_by_id[tid]
        row["price"] = round(px, 2)
        row["valueText"] = format_ticker_value(tid, px)
        row["changePct"] = round(pct, 2)
        row["changeText"] = format_signed_pct(pct)
        row["tone"] = "down" if pct < 0 else "up"
        row["note"] = f"อัปเดต {stamps['updatedAtBkk']}{note_suffix}"
        updated_ids.append(tid)

    # 1. Global equities & oil via Yahoo (with optional Finnhub / Twelve Data / Stooq fallback)
    equity_specs = [
        ("sp500", "^GSPC", "^spx", None, None),
        ("ndx", "^NDX", "^ndx", None, None),
        ("dow", "^DJI", "^dji", None, None),
        ("nvda", "NVDA", "nvda.us", "NVDA", "NVDA"),
        ("hsi", "^HSI", "^hsi", None, None),
        ("ssec", "000001.SS", "^shc", None, None),
        ("brent", "BZ=F", None, None, None),
        ("wti", "CL=F", None, None, None),
    ]
    for tid, y_sym, stooq_sym, fh_sym, td_sym in equity_specs:
        q = None
        if fh_sym and fh_key:
            q = fetch_finnhub_quote(fh_sym, fh_key)
        if not q and td_sym and td_key:
            q = fetch_twelvedata_quote(td_sym, td_key)
        if not q:
            q = fetch_yahoo_quote(y_sym)
        if not q and stooq_sym:
            q = fetch_stooq_quote(stooq_sym)
        apply_quote(tid, q)

    # 2. Spot Gold (XAUUSD)
    xau_q = fetch_spot_gold(td_key)
    apply_quote("xauusd", xau_q)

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
    for cid in ("btc", "eth"):
        apply_quote(cid, crypto_map.get(cid))

    # 5. Macro indicators (DXY, US10Y, VIX)
    dxy_q = fetch_yahoo_quote("DX-Y.NYB")
    if dxy_q and 70.0 <= dxy_q["price"] <= 140.0:
        macro["dxy"] = f"{dxy_q['price']:.2f}"
        updated_ids.append("dxy")

    us10y_q = fetch_yahoo_quote("^TNX")
    if us10y_q:
        yld = us10y_q["price"]
        if yld > 20.0:
            yld /= 10.0
        if 0.5 <= yld <= 15.0:
            macro["us10y"] = f"{yld:.2f}%"
            updated_ids.append("us10y")

    vix_q = fetch_yahoo_quote("^VIX")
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
    log(f"Updated {len(updated_ids)} feeds ({', '.join(updated_ids)}) -> {MARKET_JSON_PATH.name}")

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
