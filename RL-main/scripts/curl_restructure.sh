PLAN_ID=$1
curl -X POST http://localhost:8000/api/plan/$PLAN_ID/restructure \
  -H "Content-Type: application/json" \
  -d '{"actuals":[{"month":1,"actual_income":40000,"actual_spend":21000,"actual_save":16000,"actual_invest":3000}]}'



