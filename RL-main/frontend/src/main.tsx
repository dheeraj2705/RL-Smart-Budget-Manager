import React from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import './index.css'
import Landing from './pages/Landing'
import Planner from './pages/Planner'
import TrackProgress from './pages/TrackProgress'
import Main from './pages/Main'
import Goal from './pages/Goal'
import Schedule from './pages/Schedule'

const router = createBrowserRouter([
  { path: '/', element: <Landing /> },
  { path: '/main', element: <Main /> },
  { path: '/planner', element: <Planner /> },
  { path: '/goal', element: <Goal /> },
  { path: '/schedule', element: <Schedule /> },
  { path: '/track', element: <TrackProgress /> },
])

const rootEl = document.getElementById('root') as HTMLElement | null
if (!rootEl) {
  throw new Error('Root element not found')
}

ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
)



