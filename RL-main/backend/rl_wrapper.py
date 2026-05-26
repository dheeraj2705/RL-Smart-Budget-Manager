import os
import sys
from typing import List, Tuple, Optional
import pandas as pd
import logging
import random

# Allow importing project-level RL components
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), os.pardir))
if PROJECT_ROOT not in sys.path:
    sys.path.append(PROJECT_ROOT)

from env_personal_finance import PersonalFinanceEnv, FinanceConfig  # type: ignore
from dqn_agent import DQNAgent  # type: ignore


def round_to_nearest_20(value: float) -> float:
    """Round a value to the nearest 20."""
    return round(value / 20) * 20

from .config import FAST_MODE

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO)

# Default checkpoint path used when a model file is expected.
# We keep this constant local to avoid importing from unrelated modules.
DEFAULT_CHECKPOINT = os.path.join("checkpoints", "scheduler_dqn.pth")


def generate_schedule_from_checkpoint(monthly_income: float,
                                      avg_monthly_expense: float,
                                      plan_months: int,
                                      checkpoint_path: Optional[str] = None) -> pd.DataFrame:
    ckpt = checkpoint_path or DEFAULT_CHECKPOINT
    # Use small episodes or heuristic in FAST_MODE
    try:
        if FAST_MODE:
            logger.info("FAST_MODE enabled: using heuristic schedule generation")
            return _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)
        if not os.path.exists(ckpt):
            logger.info("Checkpoint not found at %s; using heuristic plan", ckpt)
            return _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)
        return _rollout_dqn(monthly_income, avg_monthly_expense, plan_months, ckpt)
    except Exception:
        logger.exception("Failed to generate schedule via RL; falling back to heuristic")
        return _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)


def train_and_generate(monthly_income: float,
                       avg_monthly_expense: float,
                       plan_months: int) -> Tuple[pd.DataFrame, str]:
    ckpt = DEFAULT_CHECKPOINT
    if FAST_MODE:
        logger.info("FAST_MODE enabled: skipping training, using heuristic plan")
        df = _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)
    else:
        # Training pipeline is external; attempt rollout if a checkpoint exists
        df = generate_schedule_from_checkpoint(monthly_income, avg_monthly_expense, plan_months, ckpt)
    return df, ckpt


def restructure_plan(current_wealth: float,
                     actuals: List[dict],
                     remaining_months: int,
                     checkpoint_path: Optional[str],
                     monthly_income: Optional[float] = None,
                     avg_monthly_expense: Optional[float] = None) -> Tuple[pd.DataFrame, str]:
    # For now, we restart a new plan for remaining months using same income/expense
    ckpt = checkpoint_path or DEFAULT_CHECKPOINT
    months = max(1, int(remaining_months))
    if monthly_income is None:
        monthly_income = 25000.0
    if avg_monthly_expense is None:
        avg_monthly_expense = monthly_income * 0.5

    try:
        if FAST_MODE:
            df = _heuristic_plan(monthly_income, avg_monthly_expense, months)
        else:
            if checkpoint_path and os.path.exists(checkpoint_path):
                df = _rollout_dqn(monthly_income, avg_monthly_expense, months, checkpoint_path)
            else:
                df = _heuristic_plan(monthly_income, avg_monthly_expense, months)
        # Shift wealth baseline by current_wealth to reflect accumulated progress
        if not df.empty and "Wealth" in df.columns:
            df["Wealth"] = df["Wealth"].astype(float) + float(current_wealth)
        return df, os.path.basename(ckpt)
    except Exception:
        logger.exception("Failed to restructure via RL; using heuristic plan")
        df = _heuristic_plan(monthly_income, avg_monthly_expense, months)
        if not df.empty and "Wealth" in df.columns:
            df["Wealth"] = df["Wealth"].astype(float) + float(current_wealth)
        return df, "heuristic"


def generate_schedule(monthly_income: float,
                      avg_monthly_expense: float,
                      plan_months: int,
                      checkpoint_path: Optional[str] = None) -> pd.DataFrame:
    """
    Public API: load or train the RL agent (depending on checkpoint presence)
    and return a schedule DataFrame with expected columns.
    """
    ckpt = checkpoint_path or DEFAULT_CHECKPOINT
    if not os.path.exists(ckpt) and not FAST_MODE:
        logger.info("Checkpoint missing; using heuristic plan")
        return _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)
    return generate_schedule_from_checkpoint(monthly_income, avg_monthly_expense, plan_months, checkpoint_path=ckpt)


def generate_goal_plan(monthly_income: float,
                       avg_monthly_expense: float,
                       plan_months: int,
                       checkpoint_path: Optional[str] = None) -> pd.DataFrame:
    """
    Generate a goal-oriented plan using the same DQN pipeline as scheduling.
    Returns a DataFrame that also includes percentage columns expected by the
    Goal Planner UI (SpendPct, SavePct, InvestPct).
    """
    df = generate_schedule(
        monthly_income=monthly_income,
        avg_monthly_expense=avg_monthly_expense,
        plan_months=plan_months,
        checkpoint_path=checkpoint_path,
    )

    # Ensure expected columns are present
    if not df.empty:
        income = float(monthly_income) if monthly_income else 0.0
        if income > 0:
            # Derive percentages from amounts per period
            df["SpendPct"] = (df["SpendAmt"].astype(float) * 2.0 / income).clip(lower=0.0, upper=1.0)
            df["SavePct"] = (df["SaveAmt"].astype(float) * 2.0 / income).clip(lower=0.0, upper=1.0)
            df["InvestPct"] = (df["InvestAmt"].astype(float) * 2.0 / income).clip(lower=0.0, upper=1.0)
        else:
            df["SpendPct"] = 0.0
            df["SavePct"] = 0.0
            df["InvestPct"] = 0.0

        # Round presentation columns similar to heuristic path
        for col in ("SpendPct", "SavePct", "InvestPct"):
            df[col] = df[col].round(2)
        for col in ("SpendAmt", "SaveAmt", "InvestAmt", "Wealth", "Income", "ExpenseNeed"):
            if col in df.columns:
                df[col] = df[col].astype(float).apply(round_to_nearest_20)

    return df

def _heuristic_plan(monthly_income: float, avg_monthly_expense: float, plan_months: int) -> pd.DataFrame:
    rows = []
    wealth = 0.0
    exp_min = max(0.0, avg_monthly_expense * 0.9)
    exp_max = avg_monthly_expense * 1.1

    for m in range(1, plan_months + 1):
        # two periods per month
        for p in (1, 2):
            expense_need = random.uniform(exp_min, exp_max)
            spend_pct = min(0.6, expense_need / monthly_income) if monthly_income > 0 else 0.0
            remainder = max(0.0, 1.0 - spend_pct)
            save_pct = remainder * 0.7
            invest_pct = remainder - save_pct

            spend_amt = (monthly_income * spend_pct) / 2.0
            save_amt = (monthly_income * save_pct) / 2.0
            invest_amt = (monthly_income * invest_pct) / 2.0
            wealth += save_amt + invest_amt
            rows.append({
                "Month": m,
                "Period": p,
                "Income": round_to_nearest_20(monthly_income),
                "ExpenseNeed": round_to_nearest_20(expense_need),
                "SpendAmt": round_to_nearest_20(spend_amt),
                "SaveAmt": round_to_nearest_20(save_amt),
                "InvestAmt": round_to_nearest_20(invest_amt),
                "Wealth": round_to_nearest_20(wealth),
            })
    return pd.DataFrame(rows)


def _rollout_dqn(monthly_income: float,
                 avg_monthly_expense: float,
                 plan_months: int,
                 checkpoint_path: str) -> pd.DataFrame:
    """
    Roll out a trained DQN policy in the finance environment to produce a plan.
    The environment uses two periods per month; expense need is fixed to the
    provided average for determinism.
    """
    periods_per_month = 2
    exp_min = max(0.0, avg_monthly_expense * 0.9)
    exp_max = avg_monthly_expense * 1.1
    cfg = FinanceConfig(
        monthly_income=monthly_income,
        expense_min=exp_min,
        expense_max=exp_max,
        periods_per_month=periods_per_month,
        horizon_months=plan_months,
    )
    env = PersonalFinanceEnv(cfg)
    agent = DQNAgent(state_dim=env.state_dim, action_dim=env.action_dim)
    # Load trained weights
    try:
        agent.load(checkpoint_path)
    except Exception as e:
        logger.warning("Failed to load checkpoint %s (%s); using heuristic", checkpoint_path, e)
        return _heuristic_plan(monthly_income, avg_monthly_expense, plan_months)

    rows: List[dict] = []
    state = env.reset(monthly_income=monthly_income)
    done = False
    # Force greedy behavior by setting epsilon to its minimum
    agent.epsilon = agent.epsilon_end

    while not done:
        action_idx = agent.select_action(state)
        next_state, reward, done, info = env.step(action_idx)

        # Derive ratios and amounts for this period
        ratios = env.actions[action_idx]
        spend_ratio, save_ratio, invest_ratio = float(ratios[0]), float(ratios[1]), float(ratios[2])
        income_per_period = monthly_income / periods_per_month
        spend_amt = round_to_nearest_20(income_per_period * spend_ratio)
        save_amt = round_to_nearest_20(income_per_period * save_ratio)
        invest_amt = round_to_nearest_20(income_per_period * invest_ratio)

        rows.append({
            "Month": info.get("month", 0) + 1,  # environment is 0-based internally
            "Period": info.get("period", 1),  # period is already 1-based
            "Income": round_to_nearest_20(monthly_income),
            "ExpenseNeed": round_to_nearest_20(avg_monthly_expense),
            "SpendAmt": spend_amt,
            "SaveAmt": save_amt,
            "InvestAmt": invest_amt,
            "Wealth": round_to_nearest_20(float(info.get("wealth", 0.0))),
        })

        state = next_state

    return pd.DataFrame(rows)

