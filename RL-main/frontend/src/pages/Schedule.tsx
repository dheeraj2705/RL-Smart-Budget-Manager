import { useMemo, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

type Row = Record<string, any>

export default function Schedule() {
  const [monthlyIncome, setMonthlyIncome] = useState(40000)
  const [avgExpense, setAvgExpense] = useState(20000)
  const [months, setMonths] = useState(12)
  const [title, setTitle] = useState('Schedule Plan')
  const [plan, setPlan] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  // Rewards removed

  const generate = async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/schedule/generate`, {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months, title })
      })
      const data = await res.json()
      setPlan(data.plan || data.rows || [])
      // Rewards removed from API response
    } finally { setLoading(false) }
  }

  const downloadCsv = () => {
    const headers = Object.keys(plan[0] || {})
    const lines = [headers.join(',')]
    for (const r of plan) { lines.push(headers.map(h=>r[h]).join(',')) }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${title.replace(/\s+/g,'_')}.csv`; a.click(); URL.revokeObjectURL(url)
  }

  const saveServer = async () => {
    const res = await fetch(`${API_URL}/api/plan/save`, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ title, plan, monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months })
    })
    const data = await res.json()
    alert(`Saved: ${data.id}`)
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold mb-2">Schedule Planner</h2>
        <p className="opacity-80 mb-4">Generate a month-by-month schedule using an RL agent. Adjust inputs to suit your budget and export results.</p>

        <div className="card p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <label className="text-sm">Monthly Income<input className="input w-full mt-1" type="number" value={monthlyIncome} onChange={e=>setMonthlyIncome(+e.target.value)} /></label>
            <label className="text-sm">Avg Expense<input className="input w-full mt-1" type="number" value={avgExpense} onChange={e=>setAvgExpense(+e.target.value)} /></label>
            <label className="text-sm">Plan Months<input className="input w-full mt-1" type="number" value={months} onChange={e=>setMonths(+e.target.value)} /></label>
            <label className="text-sm">Title<input className="input w-full mt-1" value={title} onChange={e=>setTitle(e.target.value)} /></label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={generate} className="btn-primary" disabled={loading}>{loading? 'Generating…':'Generate Plan'}</button>
            <button onClick={downloadCsv} className="btn-neutral" disabled={!plan.length}>Download CSV</button>
            <button onClick={saveServer} className="btn-secondary" disabled={!plan.length}>Save Plan</button>
          </div>
        </div>

        <div className="card overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="table-header">
              <tr>
                {Object.keys(plan[0]||{}).map(h=> <th key={h} className="px-3 py-2 text-left">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {plan.slice(0,200).map((r, i)=> (
                <tr key={i} className={i%2? 'bg-white':'bg-violet-50/40'}>
                  {Object.keys(plan[0]||{}).map(h=> <td key={h} className="px-3 py-2 text-slate-900 dark:text-black">{r[h]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Rewards chart removed */}
      </div>
    </div>
  )
}



