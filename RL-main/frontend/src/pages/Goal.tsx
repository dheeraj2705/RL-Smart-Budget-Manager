import { useMemo, useState } from 'react'

const API_URL = (import.meta as any)?.env?.VITE_API_URL ?? 'http://localhost:8000'

type PlanRow = Record<string, any>

export default function Goal() {
  const [monthlyIncome, setMonthlyIncome] = useState(40000)
  const [avgExpense, setAvgExpense] = useState(20000)
  // months will be inferred by backend; keep state only for showing returned summary
  const [months, setMonths] = useState<number | null>(null)
  const [goalAmount, setGoalAmount] = useState(100000)
  const [title, setTitle] = useState('Goal Plan')
  const [plan, setPlan] = useState<PlanRow[]>([])
  const [loading, setLoading] = useState(false)
  // Rewards removed

  const generate = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/goal/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, goal_amount: goalAmount, title, plan_months: 0 })
      })
      const data = await res.json()
      setPlan((data.plan || data.rows || []) as PlanRow[])
      // Rewards removed from API response
      if (data.summary?.total_months != null) setMonths(Number(data.summary.total_months))
    } finally {
      setLoading(false)
    }
  }

  const saveServer = async () => {
    if (!plan.length) return
    const res = await fetch(`${API_URL}/api/plan/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, plan, monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months, goal_amount: goalAmount })
    })
    const data = await res.json()
    alert(`Saved: ${data.id}`)
  }

  const downloadCsv = () => {
    const headers = Object.keys(plan[0] || {})
    const lines = [headers.join(',')]
    for (const r of plan) { lines.push(headers.map(h => r[h]).join(',')) }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const date = new Date().toISOString().slice(0,10).replace(/-/g,'')
    a.href = url; a.download = `${title}_plan_${date}.csv`; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold mb-2">Goal Planner</h2>
        <p className="opacity-80 mb-4">Enter your goal and constraints. We will generate a monthly plan to reach it.</p>

        <div className="card p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <label className="text-sm">Monthly Income<input className="input w-full mt-1" type="number" value={monthlyIncome} onChange={e=>setMonthlyIncome(+e.target.value)} /></label>
            <label className="text-sm">Avg Expense<input className="input w-full mt-1" type="number" value={avgExpense} onChange={e=>setAvgExpense(+e.target.value)} /></label>
            <label className="text-sm">Goal Amount<input className="input w-full mt-1" type="number" value={goalAmount} onChange={e=>setGoalAmount(+e.target.value)} /></label>
            <label className="text-sm">Title<input className="input w-full mt-1" value={title} onChange={e=>setTitle(e.target.value)} /></label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={generate} className="btn-primary" disabled={loading}>{loading? 'Generating…':'Generate Plan'}</button>
            <button onClick={downloadCsv} className="btn-neutral" disabled={!plan.length}>Download CSV</button>
          <button onClick={saveServer} className="btn-secondary" disabled={!plan.length}>Save to Server</button>
          </div>
          {months != null && (
            <div className="mt-3 text-sm opacity-80">Estimated periods to reach goal: <span className="font-semibold">{months}</span> months</div>
          )}
        </div>

        <div className="card overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="table-header">
              <tr>
                {Object.keys(plan[0] || {}).map(h => <th key={h} className="px-3 py-2 text-left">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {plan.slice(0,200).map((row, idx) => (
                <tr key={idx} className={idx % 2 ? 'bg-white' : 'bg-violet-50/40'}>
                  {Object.keys(plan[0] || {}).map(h => <td key={h} className="px-3 py-2 text-slate-900 dark:text-black">{row[h]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {/* Rewards chart removed */}
    </div>
  )
}


