import { useState } from 'react'
import { RATES, RATES_2027, SERVICE_GROUPS } from '../lib/content'
import { isNewPricing } from '../lib/config'
import Collapsible from './Collapsible'
import Rich from './Rich'

// "Short ········ ₱580" like the rate cards on her Instagram
function Row({ label, price }) {
  return (
    <div className="flex items-baseline gap-2 text-sm">
      <span>{label}</span>
      <span className="flex-1 -translate-y-1 border-b border-dotted border-cream/30" />
      <span className="font-semibold text-rose">₱{price}</span>
    </div>
  )
}
function RateBlock({ head, rows }) {
  return (
    <div className="space-y-1.5">
      <h3 className="font-display text-lg font-bold italic text-peach">{head}</h3>
      {rows.map(([l, p]) => <Row key={l} label={l} price={p} />)}
    </div>
  )
}

// Rates switch to the January 2027 prices by themselves. Until then clients can flip between both.
export function useRates() {
  const newNow = isNewPricing()
  const [era, setEra] = useState(newNow ? '2027' : 'now')
  const seg = (on) => `min-h-9 flex-1 rounded-xl text-xs font-semibold transition-colors ${on ? 'bg-cream text-ink' : 'text-cream/70'}`
  const toggle = newNow ? null : (
    <div className="flex gap-1 rounded-2xl bg-cream/5 p-1">
      <button type="button" className={seg(era === 'now')} onClick={() => setEra('now')}>Until Dec 2026</button>
      <button type="button" className={seg(era === '2027')} onClick={() => setEra('2027')}>From Jan 2027</button>
    </div>
  )
  return { rates: era === '2027' ? RATES_2027 : RATES, toggle }
}
export const priceText = (s) => (isNewPricing() && s.price2027 ? s.price2027 : s.price)

export function RatesTable() {
  const { rates: RATES, toggle } = useRates()
  return (
    <div className="space-y-4">
      {toggle}
      <section className="space-y-4 rounded-2xl border border-cream/20 bg-plum/55 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-cream/60">Base Rates</h2>
        {RATES.base.map((b) => <RateBlock key={b.head} {...b} />)}
      </section>
      <section className="space-y-4 rounded-2xl border border-cream/20 bg-plum/55 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-cream/60">Removals</h2>
        {RATES.removals.map((b) => <RateBlock key={b.head} {...b} />)}
        <div className="space-y-1 border-t border-cream/10 pt-3 text-xs text-cream/70">
          {RATES.notes.map((n) => <p key={n}><Rich text={n} /></p>)}
        </div>
      </section>
    </div>
  )
}

// Collapsible AND selectable: tap the circle to choose, tap the row to read about it.
// `selected` is the service key (biab|hardgel|softgel|hardgele); the add-on is chosen elsewhere.
export default function ServicePicker({ selected, onSelect }) {
  const [open, setOpen] = useState(null)
  return (
    <div className="space-y-5">
      {SERVICE_GROUPS.filter((g) => g.items.some((s) => s.key)).map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-cream/60">{g.title}</h2>
          {g.intro && <p className="text-[13px] leading-snug text-cream/75"><Rich text={g.intro} /></p>}
          {g.items.map((s) => {
            const on = selected === s.key
            return (
              <div key={s.key} className={`flex items-start gap-1 rounded-2xl border ${on ? 'border-cream bg-cream/[0.06]' : 'border-cream/20 bg-plum/55'}`}>
                <button type="button" aria-label={`Select ${s.name}`} aria-pressed={on} onClick={() => onSelect(on ? '' : s.key)}
                  className="flex size-14 shrink-0 items-center justify-center">
                  <span className={`flex size-6 items-center justify-center rounded-full border text-xs ${on ? 'border-cream bg-cream text-ink' : 'border-cream/40'}`}>{on ? '✓' : ''}</span>
                </button>
                <div className="min-w-0 flex-1">
                  <Collapsible tone="flat" title={s.name} right={<span className="text-xs text-rose">{priceText(s)}</span>}
                    open={open === s.key} onToggle={() => setOpen(open === s.key ? null : s.key)}>
                    <div className="space-y-2 text-[13px] leading-snug text-cream/80">
                      <p><Rich text={s.text} /></p>
                      {s.rec.length > 0 && (
                        <div>
                          <p className="text-cream/60">{s.recHeader}</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-5">{s.rec.map((r) => <li key={r}><Rich text={r} /></li>)}</ul>
                        </div>
                      )}
                    </div>
                  </Collapsible>
                </div>
              </div>
            )
          })}
        </section>
      ))}
    </div>
  )
}
