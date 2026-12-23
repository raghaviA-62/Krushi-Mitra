"""Karnataka APMC Live Mandi API routes."""
from fastapi import APIRouter, HTTPException, Query
from app.services.apmc_service import get_apmc_records, get_primary_benchmark_rates, get_commodity_7day_trend

router = APIRouter(prefix="/apmc", tags=["Karnataka APMC Live Mandi API"])


@router.get("/ticker")
async def apmc_ticker(district: str | None = None, limit: int = Query(default=24, ge=5, le=60)):
    """Real-time ticker payload for the top-of-page Karnataka APMC live price strip."""
    cache = await get_apmc_records()
    records = cache["records"]

    if district:
        filtered = [r for r in records if r["district"].lower() == district.lower()]
        if filtered:
            records = filtered

    # Prioritize diverse high-arrival commodities across distinct APMC mandis
    benchmarks = get_primary_benchmark_rates(records)
    seen_ids = {r["id"] for r in benchmarks}
    extras = [r for r in sorted(records, key=lambda x: x["arrival_tonnes"], reverse=True) if r["id"] not in seen_ids]
    ticker_items = (benchmarks + extras)[:limit]

    all_records = cache["records"]
    unique_mandis = {r["mandi"] for r in all_records}
    unique_districts = {r["district"] for r in all_records}
    total_arrival = round(sum(r["arrival_tonnes"] for r in all_records), 1)

    return {
        "status": "live",
        "sync_source": cache["sync_source"],
        "upstream_live": cache["upstream_live"],
        "last_synced_at": cache["last_synced_at"],
        "total_mandis": len(unique_mandis),
        "total_districts": len(unique_districts),
        "total_arrival_tonnes": total_arrival,
        "items": ticker_items,
    }


@router.get("/mandis")
async def list_apmc_mandis(
    q: str | None = None,
    district: str | None = None,
    category: str | None = None,
    trend: str | None = None,
    sort: str = "arrival_tonnes",
    limit: int = Query(default=60, ge=1, le=400),
    offset: int = Query(default=0, ge=0),
):
    """Search and filter wholesale arrivals across 150+ Karnataka taluk APMC mandis."""
    cache = await get_apmc_records()
    rows = list(cache["records"])

    if q:
        ql = q.strip().lower()
        rows = [
            r for r in rows
            if ql in r["crop"].lower()
            or ql in r["mandi"].lower()
            or ql in r["taluk"].lower()
            or ql in r["district"].lower()
            or ql in r["variety"].lower()
        ]
    if district:
        rows = [r for r in rows if r["district"].lower() == district.strip().lower()]
    if category:
        rows = [r for r in rows if r["category"].lower() == category.strip().lower()]
    if trend in ("up", "down", "stable"):
        rows = [r for r in rows if r["trend"] == trend]

    if sort == "price_desc":
        rows.sort(key=lambda r: r["modal_price_qtl"], reverse=True)
    elif sort == "price_asc":
        rows.sort(key=lambda r: r["modal_price_qtl"])
    elif sort == "change_desc":
        rows.sort(key=lambda r: r["change_pct"], reverse=True)
    elif sort == "mandi":
        rows.sort(key=lambda r: (r["district"], r["mandi"]))
    else:
        rows.sort(key=lambda r: r["arrival_tonnes"], reverse=True)

    total_matching = len(rows)
    return {
        "total": total_matching,
        "total_mandis": len({r["mandi"] for r in cache["records"]}),
        "sync_source": cache["sync_source"],
        "last_synced_at": cache["last_synced_at"],
        "items": rows[offset : offset + limit],
    }


@router.get("/districts")
async def apmc_districts():
    """Return all 31 Karnataka districts with APMC mandi counts and total arrivals."""
    cache = await get_apmc_records()
    summary: dict[str, dict] = {}
    for r in cache["records"]:
        d = r["district"]
        entry = summary.setdefault(d, {"district": d, "mandis": set(), "arrival_tonnes": 0.0, "top_crop": r["crop"], "top_arrival": -1.0})
        entry["mandis"].add(r["mandi"])
        entry["arrival_tonnes"] += r["arrival_tonnes"]
        if r["arrival_tonnes"] > entry["top_arrival"]:
            entry["top_arrival"] = r["arrival_tonnes"]
            entry["top_crop"] = r["crop"]

    result = [
        {
            "district": v["district"],
            "mandi_count": len(v["mandis"]),
            "arrival_tonnes": round(v["arrival_tonnes"], 1),
            "top_crop": v["top_crop"],
        }
        for v in summary.values()
    ]
    result.sort(key=lambda x: x["district"])
    return result


@router.get("/summary")
async def apmc_summary():
    """State-wide Karnataka APMC market pulse & movers."""
    cache = await get_apmc_records()
    records = cache["records"]
    top_gainer = max(records, key=lambda r: r["change_pct"])
    top_arrival = max(records, key=lambda r: r["arrival_tonnes"])
    above_msp_count = sum(1 for r in records if r["above_msp"])

    return {
        "total_mandis": len({r["mandi"] for r in records}),
        "total_districts": len({r["district"] for r in records}),
        "total_commodity_lots": len(records),
        "total_arrival_tonnes": round(sum(r["arrival_tonnes"] for r in records), 1),
        "above_msp_pct": round((above_msp_count / max(1, len(records))) * 100, 1),
        "top_gainer": top_gainer,
        "highest_arrival_mandi": top_arrival,
        "sync_source": cache["sync_source"],
        "upstream_live": cache["upstream_live"],
        "last_synced_at": cache["last_synced_at"],
    }


@router.post("/sync")
async def sync_apmc_feed():
    """Manually trigger a fresh sync of the Karnataka APMC mandi price cache."""
    cache = await get_apmc_records(force_sync=True)
    return {
        "synced": True,
        "sync_source": cache["sync_source"],
        "upstream_live": cache["upstream_live"],
        "last_synced_at": cache["last_synced_at"],
        "total_mandis": len({r["mandi"] for r in cache["records"]}),
        "records_loaded": len(cache["records"]),
    }


@router.get("/trends")
async def apmc_trends(crop: str = Query(default="Tomato"), mandi: str | None = None):
    """Return 7-day modal price trend series and Sell vs Store advisory."""
    cache = await get_apmc_records()
    trend = get_commodity_7day_trend(cache["records"], crop=crop, mandi=mandi)
    if not trend:
        raise HTTPException(404, f"No APMC trend data found for {crop}")
    return trend
