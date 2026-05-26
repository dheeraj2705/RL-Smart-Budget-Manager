import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

export default function Main() {
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('theme') || 'light')

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem('theme', theme)
  }, [theme])

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-4xl font-extrabold text-center gradient-title animate-fadeInUp">Smart Budget Manager</h1>
          <button
            aria-label="Toggle theme"
            onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
            className="btn-neutral animate-fadeInUp"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
        </div>
        <p className="text-center mb-10 animate-fadeInUp text-slate-800 dark:text-slate-100 opacity-90">Choose a tool to get started. Plan goals, generate schedules, and track your progress with clear, professional visuals.</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Link to="/goal" className="feature-tile group animate-float">
            <div className="text-2xl mb-2 flex items-center gap-2">
              <span className="transition-transform duration-300 group-hover:scale-110">🧭</span>
              <span>Goal Planner</span>
            </div>
            <p className="opacity-80">Set a target and generate a month-by-month plan to reach it.</p>
            <div className="mt-3 h-1 bg-violet-200/60 dark:bg-violet-800/60 rounded-full overflow-hidden">
              <div className="h-full w-0 group-hover:w-full bg-violet-500 transition-all duration-500"></div>
            </div>
          </Link>
          <Link to="/schedule" className="feature-tile group animate-float">
            <div className="text-2xl mb-2 flex items-center gap-2">
              <span className="transition-transform duration-300 group-hover:scale-110">🗓️</span>
              <span>Schedule Planner</span>
            </div>
            <p className="opacity-80">Create a dynamic schedule using RL-based allocations.</p>
            <div className="mt-3 h-1 bg-violet-200/60 dark:bg-violet-800/60 rounded-full overflow-hidden">
              <div className="h-full w-0 group-hover:w-full bg-violet-500 transition-all duration-500"></div>
            </div>
          </Link>
          <Link to="/track" className="feature-tile group animate-float">
            <div className="text-2xl mb-2 flex items-center gap-2">
              <span className="transition-transform duration-300 group-hover:scale-110">📊</span>
              <span>Track Progress</span>
            </div>
            <p className="opacity-80">Enter actuals, view deviations, and re-plan when needed.</p>
            <div className="mt-3 h-1 bg-violet-200/60 dark:bg-violet-800/60 rounded-full overflow-hidden">
              <div className="h-full w-0 group-hover:w-full bg-violet-500 transition-all duration-500"></div>
            </div>
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card p-6 animate-fadeInUp">
            <div className="text-sm uppercase tracking-wider opacity-70 mb-1">Powered by RL</div>
            <div className="font-semibold">Adaptive budget allocation with smart insights</div>
          </div>
          <div className="card p-6 animate-fadeInUp">
            <div className="text-sm uppercase tracking-wider opacity-70 mb-1">Elegant Visuals</div>
            <div className="font-semibold">Clean charts and subtle motion for clarity</div>
          </div>
          <div className="card p-6 animate-fadeInUp">
            <div className="text-sm uppercase tracking-wider opacity-70 mb-1">Theme Aware</div>
            <div className="font-semibold">Automatic dark mode with color-preserving accents</div>
          </div>
        </div>
      </div>
    </div>
  )
}



