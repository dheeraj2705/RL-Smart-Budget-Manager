import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'

const QUOTES = [
  'A budget is telling your money where to go instead of wondering where it went.',
  'Do not save what is left after spending; spend what is left after saving.',
  'Small savings today become big freedoms tomorrow.',
  'The best time to start budgeting was yesterday. The next best time is now.',
]

export default function Landing() {
  const [quoteIdx, setQuoteIdx] = useState(0)
  const [theme, setTheme] = useState<string>(() => localStorage.getItem('theme') || 'light')
  useEffect(() => {
    const id = setInterval(() => setQuoteIdx(i => (i + 1) % QUOTES.length), 4000)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') root.classList.add('dark')
    else root.classList.remove('dark')
    localStorage.setItem('theme', theme)
  }, [theme])

  return (
    <div className="min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <nav className="p-5 flex justify-between items-center">
        <div className="text-sm opacity-70">Prototype</div>
        <button
          aria-label="Toggle theme"
          onClick={() => setTheme(t => (t === 'dark' ? 'light' : 'dark'))}
          className="btn-neutral"
        >
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </nav>

      <main className="flex-1">
        <section className="px-6 pt-4 pb-12 flex flex-col items-center text-center">
          <div className="card p-10 max-w-6xl">
            <h1 className="text-6xl md:text-7xl font-extrabold mb-3 gradient-title animate-fadeInUp dark:!text-transparent">Smart Budget Manager</h1>
            <p className="italic tracking-wide text-base md:text-lg text-violet-800/90 dark:text-violet-200 mb-6 transition-opacity duration-300">{QUOTES[quoteIdx]}</p>
            <div className="flex gap-3 justify-center">
              <Link to="/main" className="btn-primary">Start Budgeting</Link>
            </div>
          </div>
        </section>

        <section id="features" className="px-6 pb-12">
          <div className="max-w-6xl mx-auto text-center mb-6">
            <h2 className="text-3xl font-bold mb-1">Why Choose SBM?</h2>
            <p className="opacity-75 dark:opacity-100 dark:text-slate-200">A smarter, adaptive approach to planning, scheduling, and tracking your money.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
            <Link to="/goal" className="feature-tile animate-float">
              <div className="text-2xl mb-2">💡 Insightful Planning</div>
              <p className="text-sm opacity-80">Turn goals into clear, achievable plans with feasibility insights.</p>
            </Link>
            <Link to="/schedule" className="feature-tile animate-float">
              <div className="text-2xl mb-2">🤖 RL Scheduling</div>
              <p className="text-sm opacity-80">Let a reinforcement learning agent optimize monthly allocations.</p>
            </Link>
            <Link to="/track" className="feature-tile animate-float">
              <div className="text-2xl mb-2">🔄 Adaptive Tracking</div>
              <p className="text-sm opacity-80">Track actuals and replan instantly when circumstances change.</p>
            </Link>
          </div>
        </section>

        <section id="about" className="px-6 pb-24">
          <div className="max-w-6xl mx-auto">
            <div className="card p-8 max-w-3xl mx-auto text-center">
              <h3 className="text-2xl font-semibold mb-3">About the Smart Budget Manager</h3>
              <div className="max-h-60 md:max-h-72 overflow-y-auto pr-2 text-left md:text-center opacity-90 leading-relaxed">
                Smart Budget Manager is your intelligent financial companion that helps you take control of your money effortlessly. Powered by reinforcement learning, it studies your income, expenses, and goals to create a personalized plan that balances spending, saving, and investing smartly. Instead of static budgets, it adapts to your lifestyle—guiding you month by month toward your goals with data-driven insights and dynamic financial planning.
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="text-sm p-6 text-center opacity-80">
        Built with React, Tailwind, FastAPI, and PyTorch.
      </footer>
    </div>
  )
}


