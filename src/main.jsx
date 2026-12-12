import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

class AppErrorBoundary extends React.Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Shinobi Vision render error:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return <main style={{ minHeight: '100vh', padding: 32, background: '#08090c', color: '#f3eeee', fontFamily: 'system-ui, sans-serif' }}>
        <h1>SHINOBI VISION could not load</h1>
        <p>The app hit a rendering error. Copy this message and send it to support:</p>
        <pre style={{ maxWidth: 900, padding: 16, overflow: 'auto', whiteSpace: 'pre-wrap', color: '#ffaaa5', background: '#171115', border: '1px solid #55343a', borderRadius: 6 }}>{String(this.state.error?.stack ?? this.state.error)}</pre>
        <button style={{ padding: '9px 14px', color: '#fff', background: '#7c252b', border: 0, borderRadius: 4 }} onClick={() => this.setState({ error: null })}>RETRY APP</button>
      </main>
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(<React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>)
