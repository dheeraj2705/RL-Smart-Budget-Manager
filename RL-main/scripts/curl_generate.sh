curl -X POST http://localhost:8000/api/schedule/generate \
  -H "Content-Type: application/json" \
  -d '{"monthly_income":40000,"avg_monthly_expense":20000,"plan_months":12,"title":"Emergency Fund"}'



