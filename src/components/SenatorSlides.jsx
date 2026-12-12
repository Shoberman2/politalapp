import { useEffect, useRef, useState } from 'react'
import SenatorPortrait from './SenatorPortrait'
import { Link } from 'react-router-dom'
import { senators, directory } from '../data/transition'
import '../styles/Transition.css'

export default function SenatorSlides() {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(() => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches))
  const [hover, setHover] = useState(false)
  const touch = useRef(null)
  const count = senators.length
  function move(step) {
    setIndex(i => (i + step + count) % count)
  }
  useEffect(() => {
    if (paused || hover) return
    const timer = setInterval(() => {
      if (!document.hidden) setIndex(i => (i + 1) % senators.length)
    }, 8000)
    return () => clearInterval(timer)
  }, [paused, hover])
  const current = senators[index]
  return <section className="senate-slides" aria-label="New senators" aria-roledescription="carousel"
    onKeyDown={event => {
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault()
        setPaused(true)
        move(event.key === 'ArrowLeft' ? -1 : 1)
      }
    }}>
    <div>
      <h2>Meet the New Senators</h2>
      <Link className="btn-text" to={directory}>Who’s joining and leaving Congress?</Link>
    </div>
    <div className="senate-reader">
      <Link to={current.path} className="senate-slide" onFocus={() => setPaused(true)}
        onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
        onTouchStart={e => { touch.current = e.touches[0].clientX; setPaused(true) }}
        onTouchEnd={e => {
          if (touch.current === null) return
          const dx = e.changedTouches[0].clientX - touch.current
          if (Math.abs(dx) > 45) { e.preventDefault(); move(dx < 0 ? 1 : -1) }
          touch.current = null
        }}>
        <span key={current.code} className="senate-person">
          <SenatorPortrait member={current} size={116} />
          <span className="senate-text">
            <strong>{current.name}</strong>
            <span>{current.seat} · {current.party}</span>
            <span>{current.code === 'OK' ? 'Succeeded' : 'Succeeds'} {current.prior}</span>
          </span>
        </span>
      </Link>
      <div className="senate-controls">
        <button className="btn-secondary" onClick={() => { setPaused(true); move(-1) }}>Previous</button>
        <span aria-live={paused ? 'polite' : 'off'}><span className="visually-hidden">{current.name} </span>{index + 1} of {count}</span>
        <button className="btn-secondary" onClick={() => { setPaused(true); move(1) }}>Next</button>
        <button className="btn-secondary" onClick={() => setPaused(p => !p)}>{paused ? 'Play' : 'Pause'}</button>
      </div>
    </div>
  </section>
}
