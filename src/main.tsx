import { Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Lab } from './Lab'
import './style.css'

function Mark() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M2 2h8v8H2zM14 2h8v8h-8zM2 14h8v8H2z" stroke="currentColor" strokeWidth="2" />
      <path
        d="M5 5h2v2H5zM17 5h2v2h-2zM5 17h2v2H5zM14 14h3v3h-3zM19 14h3v3h-3zM17 17h3v3h-3zM20 20h2v2h-2zM14 20h2v2h-2z"
        fill="currentColor"
      />
    </svg>
  )
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <main className="shell essay">
        <h1>Reopen the experiment</h1>
        <p>An unexpected error interrupted the lab. Reload to start with a fresh QR code.</p>
        <button onClick={() => location.reload()}>Reload QRX</button>
      </main>
    ) : (
      this.props.children
    )
  }
}
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <a className="skip" href="#lab">
      Skip to experiment
    </a>
    <header className="site-header">
      <div className="shell header-row">
        <a className="brand" href="#top">
          <Mark />
          QRX
        </a>
        <nav aria-label="Explore QRX">
          <a href="#lab" className="nav-lab">
            Lab
          </a>
          <a href="#encode">Encoding</a>
          <a href="#predict">Predict</a>
          <a href="#anatomy">Anatomy</a>
          <a href="#microscope">Microscope</a>
          <a href="#experiments">Experiments</a>
        </nav>
        <a href="#challenge" className="header-challenge">
          Challenge
        </a>
      </div>
    </header>
    <main className="shell" id="top">
      <Lab />
    </main>
    <footer>
      <div className="shell footer-inner">
        <span className="brand">
          <Mark />
          QRX
        </span>
        <p>The Four Musketeers · Semey Bilim-Innovation Lyceum, Kazakhstan</p>
        <span>Global Virtual Hackathon 2026 · Senior Division</span>
      </div>
    </footer>
  </ErrorBoundary>
)
