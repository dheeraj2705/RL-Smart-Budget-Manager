import os
import json
import uuid
from datetime import datetime
from typing import Tuple, Optional, Dict, Any
import pandas as pd

from .schemas import PlanSaveRequest, ProgressPayload
import logging

logger = logging.getLogger(__name__)


DATA_DIR = "outputs"
META_FILE = os.path.join(DATA_DIR, "plans_meta.json")


def _load_meta() -> dict:
    if os.path.exists(META_FILE):
        with open(META_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    return {}


def _save_meta(meta: dict):
    os.makedirs(DATA_DIR, exist_ok=True)
    with open(META_FILE, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)


def save_plan(payload: PlanSaveRequest) -> Tuple[str, str]:
    os.makedirs(DATA_DIR, exist_ok=True)
    plan_id = str(uuid.uuid4())
    date_str = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    filename = f"{payload.title.replace(' ', '_')}_plan_{date_str}.csv"
    csv_path = os.path.join(DATA_DIR, filename)

    df = pd.DataFrame(payload.plan)
    df.to_csv(csv_path, index=False)

    meta = _load_meta()
    meta[plan_id] = {
        "id": plan_id,
        "title": payload.title,
        "notes": payload.notes,
        "created_at": date_str,
        "csv_path": csv_path,
        "months": int(df["Month"].max()) if "Month" in df.columns and not df.empty else None,
        "goal_amount": payload.goal_amount,
        "monthly_income": payload.monthly_income,
        "avg_monthly_expense": payload.avg_monthly_expense,
    }
    _save_meta(meta)
    return plan_id, csv_path


def list_plans():
    meta = _load_meta()
    return list(meta.values())


def get_plan_csv_path(plan_id: str) -> Optional[str]:
    meta = _load_meta()
    entry = meta.get(plan_id)
    if not entry:
        return None
    return entry.get("csv_path")


def get_plan_meta(plan_id: str) -> Optional[Dict[str, Any]]:
    meta = _load_meta()
    return meta.get(plan_id)


def get_plan_json(plan_id: str):
    csv_path = get_plan_csv_path(plan_id)
    if not csv_path or not os.path.exists(csv_path):
        return None
    df = pd.read_csv(csv_path)
    return {"plan": df.to_dict(orient="records")}


def save_progress_and_compute(plan_id: str, payload: ProgressPayload):
    csv_path = get_plan_csv_path(plan_id)
    if not csv_path or not os.path.exists(csv_path):
        return None
    df = pd.read_csv(csv_path)

    # Build actuals DataFrame
    act_df = pd.DataFrame([a.dict() for a in payload.actuals])
    if not act_df.empty:
        act_df = act_df.sort_values("month")

    # Compute deviations and cumulative wealth (actual vs planned)
    merged = df.merge(act_df, left_on="Month", right_on="month", how="left")
    merged["actual_income"].fillna(merged["Income"], inplace=True)
    merged["actual_spend"].fillna(0.0, inplace=True)
    merged["actual_save"].fillna(0.0, inplace=True)
    merged["actual_invest"].fillna(0.0, inplace=True)

    merged["planned_total"] = merged["SaveAmt"].astype(float) + merged["InvestAmt"].astype(float)
    merged["actual_total"] = merged["actual_save"].astype(float) + merged["actual_invest"].astype(float)
    merged["deviation"] = merged["actual_total"] - merged["planned_total"]

    merged["actual_wealth"] = merged["actual_total"].cumsum()
    merged["planned_wealth"] = merged["Wealth"].astype(float)

    # Overspend flag: if actual_spend > ExpenseNeed * 1.1
    try:
        merged["overspend_flag"] = (merged["actual_spend"] > merged["ExpenseNeed"].astype(float) * 1.1).astype(int)
    except Exception:
        logger.exception("Failed to compute overspend_flag")
        merged["overspend_flag"] = 0

    series = {
        "planned_wealth": merged[["Month", "planned_wealth"]].to_dict(orient="records"),
        "actual_wealth": merged[["Month", "actual_wealth"]].to_dict(orient="records"),
    }

    deviations = merged[["Month", "deviation"]].to_dict(orient="records")

    return {
        "series": series,
        "deviations": deviations,
        "rows": merged.to_dict(orient="records"),
    }


def compute_current_wealth_and_remaining(plan_id: str, payload: ProgressPayload):
    csv_path = get_plan_csv_path(plan_id)
    if not csv_path or not os.path.exists(csv_path):
        return 0.0, 1
    df = pd.read_csv(csv_path)
    months_total = int(df["Month"].max()) if not df.empty else 1

    act_df = pd.DataFrame([a.dict() for a in payload.actuals])
    if act_df.empty:
        current_wealth = 0.0
        remaining = months_total
    else:
        act_df = act_df.sort_values("month")
        act_df["actual_total"] = act_df[["actual_save", "actual_invest"]].fillna(0.0).sum(axis=1)
        current_wealth = float(act_df["actual_total"].cumsum().iloc[-1])
        last_month = int(act_df["month"].iloc[-1])
        remaining = max(1, months_total - last_month)
    return current_wealth, remaining


