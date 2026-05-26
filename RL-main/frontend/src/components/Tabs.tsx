import { ReactNode } from 'react'

export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string)=>void }) {
  return (
    <div className="flex gap-2 mb-4">
      {tabs.map(t => (
        <button key={t} onClick={()=>onChange(t)} className={`px-3 py-2 rounded-md transition-colors ${active===t? 'bg-violet-600 text-white':'bg-violet-100 hover:bg-violet-200 text-slate-900'}`}>{t}</button>
      ))}
    </div>
  )
}



