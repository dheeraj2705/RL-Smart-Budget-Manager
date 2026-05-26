import { useEffect, useMemo, useState } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

type PlanMeta = { id: string; title: string }

export default function TrackProgress() {
  const [plans, setPlans] = useState<PlanMeta[]>([])
  const [selected, setSelected] = useState<string>('')
  const [rows, setRows] = useState<any[]>([])
  const [actuals, setActuals] = useState<any[]>([])
  const [series, setSeries] = useState<{planned_wealth:any[]; actual_wealth:any[]}>({planned_wealth:[], actual_wealth:[]})
  const [overspend, setOverspend] = useState(false)
  const [uploadInfo, setUploadInfo] = useState<string>('')
  const [report, setReport] = useState<any | null>(null)
  const [restructured, setRestructured] = useState<any[] | null>(null)
  const [showRestructured, setShowRestructured] = useState(false)

  useEffect(() => {
    fetch(`${API_URL}/api/plan/list`).then(r=>r.json()).then(setPlans)
  }, [])

  const loadPlan = async (id: string) => {
    setSelected(id)
    const res = await fetch(`${API_URL}/api/plan/${id}`)
    const data = await res.json()
    setRows(data.plan || [])
  }

  const pushActual = () => {
    const idx = (actuals.length) + 1
    setActuals([...actuals, { month: idx, monthStr: '', actual_income: 0, actual_spend: 0, actual_save: 0, actual_invest: 0 }])
  }

  const buildPayload = () => {
    return { actuals: actuals.map(({ month, actual_income, actual_spend, actual_save, actual_invest }: any) => ({ month, actual_income, actual_spend, actual_save, actual_invest })) }
  }

  const compute = async () => {
    // Call backend if available, but also compute client-side report for instant feedback
    try {
      const res = await fetch(`${API_URL}/api/plan/${selected}/progress`, {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(buildPayload())
      })
      const data = await res.json()
      if (data?.series) setSeries(data.series)
    } catch {}

    // Client-side deviation and summary
    // Compare like-for-like first N months where actuals exist
    const monthsEntered = actuals.length
    const plannedFirstN = monthsEntered > 0
      ? rows.filter((r:any)=>Number(r.Month) >= 1).sort((a:any,b:any)=>Number(a.Month)-Number(b.Month)).slice(0, monthsEntered)
      : rows

    const plannedTotals = plannedFirstN.reduce((acc, r: any) => {
      acc.spend += Number(r.SpendAmt || 0)
      acc.save += Number(r.SaveAmt || 0)
      acc.invest += Number(r.InvestAmt || 0)
      return acc
    }, { spend: 0, save: 0, invest: 0 })

    const actualTotals = actuals.reduce((acc, a: any) => {
      acc.income += Number(a.actual_income || 0)
      acc.spend += Number(a.actual_spend || 0)
      acc.save += Number(a.actual_save || 0)
      acc.invest += Number(a.actual_invest || 0)
      return acc
    }, { income: 0, spend: 0, save: 0, invest: 0 })

    // Wealth comparison: use wealth at month N if present, else cumulative save+invest of first N months
    let wealthPlanned = 0
    if (plannedFirstN.length) {
      const last = plannedFirstN[plannedFirstN.length - 1]
      if (last.Wealth != null && last.Wealth !== '') {
        wealthPlanned = Number(last.Wealth)
      } else {
        wealthPlanned = plannedFirstN.reduce((w:number,r:any)=> w + Number(r.SaveAmt||0) + Number(r.InvestAmt||0), 0)
      }
    }
    const wealthActual = actuals.reduce((w: number, a: any) => w + Number(a.actual_save||0) + Number(a.actual_invest||0), 0)

    const pct = (a:number, b:number) => (b === 0 ? 0 : ((a - b) / b) * 100)
    const newReport = {
      plannedTotals,
      actualTotals,
      wealthPlanned,
      wealthActual,
      dev: {
        spend: pct(actualTotals.spend, plannedTotals.spend),
        save: pct(actualTotals.save, plannedTotals.save),
        invest: pct(actualTotals.invest, plannedTotals.invest),
        wealth: pct(wealthActual, wealthPlanned),
      }
    }
    setReport(newReport)
    const flagged = newReport.dev.spend > 10
    setOverspend(flagged)
    // Rather than confirm, show a visible warning banner; restructuring remains manual
  }

  const restructure = async () => {
    const res = await fetch(`${API_URL}/api/plan/${selected}/restructure`, {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(buildPayload())
    })
    const data = await res.json()
    const newRows = data.plan || []
    setRestructured(newRows)
    alert(`Replanned using ${data.model_version}, months: ${data.summary.total_months}`)
    setShowRestructured(true)
  }

  const onUploadCsv = async (file: File) => {
    const form = new FormData()
    form.append('file', file)
    const r = await fetch(`${API_URL}/api/upload/csv`, { method: 'POST', body: form })
    const meta = await r.json()
    setUploadInfo(`${meta.kind} CSV detected (${meta.rows} rows)`)    
    if (meta.kind === 'actuals') {
      // Parse client-side to build actuals quickly
      const text = await file.text()
      const lines = text.split(/\r?\n/).filter(Boolean)
      const headers = lines[0].split(',')
      const idx = (h: string) => headers.findIndex(x => x.toLowerCase() === h)
      const iMonth = idx('month')
      const iIncome = idx('actual_income')
      const iSpend = idx('actual_spend')
      const iSave = idx('actual_save')
      const iInvest = idx('actual_invest')
      const parsed: any[] = []
      for (let i=1;i<lines.length;i++) {
        const cols = lines[i].split(',')
        parsed.push({
          month: Number(cols[iMonth]||0),
          actual_income: Number(cols[iIncome]||0),
          actual_spend: Number(cols[iSpend]||0),
          actual_save: Number(cols[iSave]||0),
          actual_invest: Number(cols[iInvest]||0),
        })
      }
      setActuals(parsed)
    }
  }

  // Build client-side chart data so the plot is visible before compute()
  const chartData = useMemo(() => {
    // Planned series from rows (CSV): prefer Wealth if present; otherwise cumulative Save+Invest
    const byMonth: Record<number, { planned?: number }> = {}
    let cumulative = 0
    for (const r of rows) {
      const m = Number(r.Month)
      if (!Number.isFinite(m)) continue
      const wealth = r.Wealth
      if (wealth !== undefined && wealth !== null && wealth !== '') {
        byMonth[m] = { planned: Number(wealth) }
      } else {
        const add = Number(r.SaveAmt || 0) + Number(r.InvestAmt || 0)
        cumulative += add
        byMonth[m] = { planned: cumulative }
      }
    }

    // Actual series from entered actuals: cumulative save+invest per month order
    let actualCum = 0
    const actualByMonth: Record<number, number> = {}
    for (const a of actuals) {
      const m = Number(a.month)
      if (!Number.isFinite(m) || m <= 0) continue
      actualCum += Number(a.actual_save || 0) + Number(a.actual_invest || 0)
      actualByMonth[m] = actualCum
    }

    // Merge months in ascending order
    const months = Array.from(new Set([...Object.keys(byMonth).map(Number), ...Object.keys(actualByMonth).map(Number)])).sort((a,b)=>a-b)
    return months.map(m => ({
      Month: m,
      planned: byMonth[m]?.planned ?? null,
      actual: actualByMonth[m] ?? null,
    }))
  }, [rows, actuals])

  // Data for pie: prefer actual totals when available
  const pieData = useMemo(() => {
    const aSpend = actuals.reduce((s, a:any)=> s + Number(a.actual_spend||0), 0)
    const aSave = actuals.reduce((s, a:any)=> s + Number(a.actual_save||0), 0)
    const aInvest = actuals.reduce((s, a:any)=> s + Number(a.actual_invest||0), 0)
    if (aSpend + aSave + aInvest > 0) {
      return [
        { name: 'Spend', value: aSpend },
        { name: 'Save', value: aSave },
        { name: 'Invest', value: aInvest },
      ]
    }
    const pSpend = rows.reduce((s:any,r:any)=>s+Number(r.SpendAmt||0),0)
    const pSave = rows.reduce((s:any,r:any)=>s+Number(r.SaveAmt||0),0)
    const pInvest = rows.reduce((s:any,r:any)=>s+Number(r.InvestAmt||0),0)
    return [
      { name: 'Spend', value: pSpend },
      { name: 'Save', value: pSave },
      { name: 'Invest', value: pInvest },
    ]
  }, [rows, actuals])

  return (
    <div className="min-h-screen p-6">
      <h2 className="text-3xl font-bold mb-2">Track Progress</h2>
      <p className="opacity-80 mb-4">Enter actuals to compute deviations and updated wealth. If overspend exceeds 10%, you can restructure the plan in one click.</p>
      <div className="flex gap-2 mb-4">
        <select className="input" value={selected} onChange={e=>loadPlan(e.target.value)}>
          <option value="">Select a saved plan…</option>
          {plans.map(p=> <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
        <button onClick={pushActual} className="btn-neutral" disabled={!selected} title="Add a new month row">Add Actual Row</button>
        <button onClick={compute} className="btn-primary" disabled={!selected} title="Compute deviations and wealth">Compute</button>
        <button onClick={restructure} className="btn-secondary" disabled={!selected} title="Re-plan if there is sustained overspend">Restructure Plan</button>
        {restructured && (
          <>
            <button className="btn-neutral" onClick={()=>setShowRestructured(s=>!s)}>{showRestructured? 'Hide':'View'} Restructured Plan</button>
            <button
              className="btn-neutral"
              onClick={() => {
                const headers = Object.keys(restructured[0] || {})
                const lines = [headers.join(',')]
                for (const r of restructured) { lines.push(headers.map(h=> r[h]).join(',')) }
                const blob = new Blob([lines.join('\n')], { type: 'text/csv' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url; a.download = `restructured_plan_${new Date().toISOString().slice(0,10)}.csv`; a.click(); URL.revokeObjectURL(url)
              }}
            >Download New Plan</button>
          </>
        )}
        <label className="ml-auto text-sm text-slate-700 flex items-center gap-2">
          <span className="px-2 py-1 bg-white border rounded">Upload Actuals CSV</span>
          <input type="file" accept=".csv" className="hidden" onChange={e=>{ const f=e.target.files?.[0]; if (f) onUploadCsv(f) }} />
        </label>
      </div>
      {uploadInfo && <div className="text-xs text-slate-600 mb-2">{uploadInfo}</div>}

      {!!actuals.length && (
        <div className="card overflow-auto mb-6">
          <table className="min-w-full text-sm">
            <thead className="table-header">
              <tr>
                <th className="px-2 py-1">Month</th>
                <th className="px-2 py-1">Income</th>
                <th className="px-2 py-1">Spend</th>
                <th className="px-2 py-1">Save</th>
                <th className="px-2 py-1">Invest</th>
              </tr>
            </thead>
            <tbody>
              {actuals.map((a, i) => (
                <tr key={i}>
                  <td className="px-2 py-1"><input className="input w-40" type="month" value={a.monthStr} onChange={e=>{ const v=[...actuals]; v[i].monthStr=e.target.value; v[i].month=i+1; setActuals(v) }} /></td>
                  <td className="px-2 py-1"><input className="input w-28" type="number" value={a.actual_income} onChange={e=>{ const v=[...actuals]; v[i].actual_income=+e.target.value; setActuals(v) }} /></td>
                  <td className="px-2 py-1"><input className="input w-28" type="number" value={a.actual_spend} onChange={e=>{ const v=[...actuals]; v[i].actual_spend=+e.target.value; setActuals(v) }} /></td>
                  <td className="px-2 py-1"><input className="input w-28" type="number" value={a.actual_save} onChange={e=>{ const v=[...actuals]; v[i].actual_save=+e.target.value; setActuals(v) }} /></td>
                  <td className="px-2 py-1"><input className="input w-28" type="number" value={a.actual_invest} onChange={e=>{ const v=[...actuals]; v[i].actual_invest=+e.target.value; setActuals(v) }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {report && (
        <div className="card p-4 mb-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
            <div>
              <div className="opacity-70">Spend deviation</div>
              <div className="font-semibold">{report.dev.spend.toFixed(1)}%</div>
            </div>
            <div>
              <div className="opacity-70">Save deviation</div>
              <div className="font-semibold">{report.dev.save.toFixed(1)}%</div>
            </div>
            <div>
              <div className="opacity-70">Invest deviation</div>
              <div className="font-semibold">{report.dev.invest.toFixed(1)}%</div>
            </div>
            <div>
              <div className="opacity-70">Wealth deviation</div>
              <div className="font-semibold">{report.dev.wealth.toFixed(1)}%</div>
            </div>
          </div>
          <div className="mt-3 text-sm">
            {report.dev.wealth >= 0 && report.dev.spend <= 10 ? (
              <div className="p-3 rounded bg-emerald-100 text-emerald-900">🎉 You're on track! Wealth is growing as planned. Keep it up!</div>
            ) : (
              <div className="p-3 rounded bg-amber-100 text-amber-900">⚠️ You may be off track. Review spending and consider restructuring.</div>
            )}
          </div>
        </div>
      )}

      <div className="h-80 card p-4">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={(series.planned_wealth?.length && series.actual_wealth?.length)
              ? (series.planned_wealth as any[]).map((p: any, idx: number) => ({
                  Month: p.Month,
                  planned: p.planned_wealth,
                  actual: (series.actual_wealth as any[])?.[idx]?.actual_wealth ?? null,
                }))
              : chartData}
          >
            <XAxis dataKey="Month" label={{ value: 'Month', position: 'insideBottomRight', offset: -5 }} />
            <YAxis label={{ value: 'Cumulative Wealth', angle: -90, position: 'insideLeft' }} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="planned" stroke="#8b5cf6" />
            <Line type="monotone" dataKey="actual" stroke="#6366f1" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        <div className="h-80 card p-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows}>
              <XAxis dataKey="Month" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="SpendAmt" stackId="a" fill="#fda4af" />
              <Bar dataKey="SaveAmt" stackId="a" fill="#a78bfa" />
              <Bar dataKey="InvestAmt" stackId="a" fill="#93c5fd" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="h-80 card p-4">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie dataKey="value" data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={80} label>
                <Cell fill="#fda4af" />
                <Cell fill="#a78bfa" />
                <Cell fill="#93c5fd" />
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {overspend && (
        <div className="mt-4 p-3 rounded bg-amber-100 text-amber-900">
          ⚠️ Overspending detected (&gt;10%). You can restructure the remaining months. <button className="ml-2 underline" onClick={restructure}>Replan Now</button>
        </div>
      )}

      {showRestructured && restructured && (
        <div className="card overflow-auto mt-4">
          <h3 className="text-xl font-semibold p-4 pb-0">Restructured Plan</h3>
          <table className="min-w-full text-sm">
            <thead className="table-header">
              <tr>
                {Object.keys(restructured[0] || {}).map(h => <th key={h} className="px-3 py-2 text-left">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {restructured.slice(0,200).map((row, idx) => (
                <tr key={idx} className={idx % 2 ? 'bg-white/80' : 'bg-violet-50/40'}>
                  {Object.keys(restructured[0] || {}).map(h => <td key={h} className="px-3 py-2">{row[h]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}


