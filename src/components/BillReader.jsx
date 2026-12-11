import { useRef, useState } from 'react'
import '../styles/BillReader.css'

// Public Law 118-273. See also SSA's Social Security Fairness Act guidance.
const slides = [
  {
    label: 'Summary',
    title: 'Social Security Fairness Act',
    text: 'The law ended two rules that reduced Social Security payments for some people with public pensions.',
  },
  {
    label: 'Who it affects',
    title: 'Who Gets Higher Payments?',
    text: 'Some retired teachers and firefighters qualify. The change also covers some spouses and surviving spouses.',
  },
  {
    label: 'Outcome',
    title: 'Signed Into Law',
    text: 'The law was signed on January 5, 2025. It applies to benefits payable from January 2024.',
  },
]

export default function BillReader() {
  const [active, setActive] = useState(0)
  const start = useRef(null)

  function swipe(event) {
    if (!start.current) return
    const dx = event.changedTouches[0].clientX - start.current.clientX
    const dy = event.changedTouches[0].clientY - start.current.clientY
    start.current = null
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return
    const next = active + (dx < 0 ? 1 : -1)
    if (slides[next]) setActive(next)
  }

  return (
    <div className="bill-reader">
      <div className="bill-switch" role="group" aria-label="Read the bill">
        {slides.map(({ label }, index) => (
          <button key={label} type="button" aria-pressed={index === active} onClick={() => setActive(index)}>
            {label}
          </button>
        ))}
      </div>
      <div className="bill-window" aria-live="polite"
        onTouchStart={event => { start.current = event.touches[0] }} onTouchEnd={swipe}>
        <div className="bill-track" style={{ transform: 'translateX(' + (-100 * active) + '%)' }}>
          {slides.map(({ title, text }, index) => (
            <div key={title} aria-hidden={index !== active}>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </div>
      <a className="btn-text" href="https://www.congress.gov/bill/118th-congress/house-bill/82">Read H.R. 82 on Congress.gov</a>
    </div>
  )
}
