from typing import List, Optional
from pydantic import BaseModel, Field, conint, confloat


class GoalGenerateRequest(BaseModel):
    monthly_income: confloat(gt=0)
    avg_monthly_expense: confloat(ge=0)
    goal_amount: confloat(gt=0)
    # Allow backend to infer months when omitted or 0
    plan_months: Optional[conint(ge=0, le=240)] = None
    title: Optional[str] = None


class ScheduleGenerateRequest(BaseModel):
    monthly_income: confloat(gt=0)
    avg_monthly_expense: confloat(ge=0)
    plan_months: conint(gt=0, le=240)
    title: Optional[str] = None
    mode: Optional[str] = Field(default="load_and_generate", description="load_and_generate or train_and_generate")
    checkpoint_path: Optional[str] = None


class PlanSaveRequest(BaseModel):
    title: str
    notes: Optional[str] = None
    plan: List[dict]
    monthly_income: Optional[float] = None
    avg_monthly_expense: Optional[float] = None
    goal_amount: Optional[float] = None
    plan_months: Optional[int] = None


class ActualEntry(BaseModel):
    month: conint(gt=0)
    actual_income: Optional[float] = None
    actual_spend: Optional[float] = None
    actual_save: Optional[float] = None
    actual_invest: Optional[float] = None


class ProgressPayload(BaseModel):
    actuals: List[ActualEntry]



