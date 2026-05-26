import { useState } from 'react'
import { Tabs } from '../components/Tabs'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

type PlanRow = Record<string, any>

export default function Planner() {
  const [monthlyIncome, setMonthlyIncome] = useState(40000)
  const [avgExpense, setAvgExpense] = useState(20000)
  const [months, setMonths] = useState(12)
  const [title, setTitle] = useState('My Plan')
  const [goalAmount, setGoalAmount] = useState(100000)
  const [plan, setPlan] = useState<PlanRow[]>([])
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'Schedule'|'Goal'>('Schedule')

  const generate = async () => {
    setLoading(true)
    try {
      const url = tab === 'Schedule' ? '/api/schedule/generate' : '/api/goal/generate'
      const body = tab === 'Schedule'
        ? { monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months, title }
        : { monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months, goal_amount: goalAmount, title }
      const res = await fetch(`${API_URL}${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
      const data = await res.json()
      setPlan((data.plan || data.plan?.rows || data.rows || data) ?? [])
    } finally {
      setLoading(false)
    }
  }

  const downloadCsv = () => {
    const headers = Object.keys(plan[0] || {})
    const lines = [headers.join(',')]
    for (const r of plan) {
      lines.push(headers.map(h => r[h]).join(','))
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const date = new Date().toISOString().slice(0,10).replace(/-/g,'')
    a.href = url
    a.download = `${title}_plan_${date}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const saveServer = async () => {
    const res = await fetch(`${API_URL}/api/plan/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, plan, monthly_income: monthlyIncome, avg_monthly_expense: avgExpense, plan_months: months })
    })
    const data = await res.json()
    alert(`Saved: ${data.id}`)
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto p-6">
        <h2 className="text-3xl font-bold mb-4">Planner</h2>
        <p className="opacity-80 mb-4">Create a schedule using RL or set a clear goal-based plan. Configure inputs below and generate a professional, exportable plan.</p>
        <Tabs tabs={["Schedule","Goal"]} active={tab} onChange={(t)=>setTab(t as any)} />

        {tab === 'Schedule' && (
          <div className="card p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input className="input" type="number" value={monthlyIncome} onChange={e=>setMonthlyIncome(+e.target.value)} placeholder="Monthly Income" title="Average monthly income" />
              <input className="input" type="number" value={avgExpense} onChange={e=>setAvgExpense(+e.target.value)} placeholder="Avg Expense" title="Average monthly expense" />
              <input className="input" type="number" value={months} onChange={e=>setMonths(+e.target.value)} placeholder="Plan Months" title="Number of months in the plan" />
              <input className="input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" />
            </div>
          </div>
        )}

        {tab === 'Goal' && (
          <div className="card p-4 mb-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input className="input" type="number" value={monthlyIncome} onChange={e=>setMonthlyIncome(+e.target.value)} placeholder="Monthly Income" />
              <input className="input" type="number" value={avgExpense} onChange={e=>setAvgExpense(+e.target.value)} placeholder="Monthly Expense Goal" />
              <input className="input" type="number" value={months} onChange={e=>setMonths(+e.target.value)} placeholder="Target Months" />
              <input className="input" type="number" value={goalAmount} onChange={e=>setGoalAmount(+e.target.value)} placeholder="Target Wealth Goal" />
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-4 gap-3">
              <input className="input" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" />
            </div>
          </div>
        )}

        <div className="flex gap-2 mb-4">
          <button onClick={generate} className="btn-primary" disabled={loading}>{loading ? 'Generating...' : 'Generate Plan'}</button>
          <button onClick={downloadCsv} className="btn-neutral" disabled={!plan.length}>Download CSV</button>
          <button onClick={saveServer} className="btn-secondary" disabled={!plan.length}>Save to Server</button>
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
    </div>
  )
}


