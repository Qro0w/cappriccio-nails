import Select, { Chevron } from '../../components/Select'
import { Reveal } from '../../components/Collapsible'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { parseISO, startOfMonth } from 'date-fns'
import { supabase } from '../../lib/supabase'
import { IG_DM_URL, IG_HANDLE, INTENSIVE_FEE, LENGTHS, REMOVALS, SERVICES, NEW_PRICES_FROM, calcPrice, intensiveAllowed, isNewPricing, priceBreakdown, removalOptions } from '../../lib/config'
import { policiesFrom, policyVersionFrom, usePublicSettings } from '../../lib/publicSettings'
import { EmptyState, Skeleton } from '../../components/Feedback'
import { AFTER_RESERVE, F_HARD_NOTE, HARD_FULL_NOTE, REMOVAL_NOTE, SERVICE_GROUPS, TIER_NOTE, policyAccepted, savePolicyAccepted, POLICY_INTRO } from '../../lib/content'
import Rich from '../../components/Rich'

// the 5pm-only notes belong to the December 2026 sheet rules; they disappear once December is over
const SHEET_MONTHS_LEFT = new Date() < new Date('2027-01-01T00:00:00+08:00')
import { IgIcon } from '../../components/Icons'
import { cleanIg, cleanPhone, fmtDate, fmtTime, peso, validPhone } from '../../lib/format'
import { BackLink, Btn, Card, ErrorText, Field, FieldError, FormAlert, Shell, inputCls, scrollToFirst } from '../../components/ui'
import Calendar from '../../components/Calendar'
import PolicyGate from '../../components/PolicyGate'
import ServicePicker, { RatesTable } from '../../components/ServicePicker'
import TierPicker from '../../components/TierPicker'

const INTENSIVE_TEXT = SERVICE_GROUPS.find((g) => g.title === 'Add-on service').items[0].text

const EMPTY = { full_name: '', instagram: '', phone: '', age: '', service: '', length: '', removal: '', tier: '', intensive: false }

// Values that actually get used (length only for extensions, intensive only when allowed)
const effective = (f) => {
  const ext = SERVICES[f.service]?.ext
  const canIntensive = !!(f.service && f.tier && f.removal && intensiveAllowed(f.service, f.tier, f.removal))
  return { ext, length: ext ? f.length : null, canIntensive, intensive: canIntensive && f.intensive }
}

// Every check for the booking form, in the order the fields appear on the page
function validate(f) {
  const e = effective(f)
  const out = []
  const add = (id, label, msg) => out.push({ id, label, msg })
  if (!f.service) add('f-service', 'Service', 'Please choose a service.')
  if (f.service && e.ext && !f.length) add('f-length', 'Length', 'Please choose a length.')
  if (f.service && !f.removal) add('f-removal', 'Removal', 'Please choose an option (or "No removal").')
  if (f.service && !f.tier) add('f-tier', 'Design tier', 'Please choose a design tier.')
  if (!f.full_name.trim()) add('f-name', 'Name', 'Please enter your name.')
  else if (f.full_name.trim().length < 2) add('f-name', 'Name', 'Please enter your full name.')
  const ig = f.instagram.trim().replace(/^@/, '')
  if (!ig) add('f-ig', 'Instagram handle', 'Please enter your Instagram handle.')
  else if (/\s/.test(ig)) add('f-ig', 'Instagram handle', 'Instagram handles can’t have spaces.')
  if (!f.phone.trim()) add('f-phone', 'Phone number', 'Please enter your phone number.')
  else if (!validPhone(f.phone)) add('f-phone', 'Phone number', 'Please enter a valid PH mobile number, e.g. 0917 123 4567.')
  if (!f.age) add('f-age', 'Age', 'Please enter your age.')
  else if (Number(f.age) < 1 || Number(f.age) > 99) add('f-age', 'Age', 'Please enter a valid age.')
  return out
}

function Build({ form, setForm, onNext, onBack }) {
  const set = (k, v) => setForm({ ...form, [k]: v })
  const [rates, setRates] = useState(false)
  const [breakdown, setBreakdown] = useState(false)
  const [tried, setTried] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [checking, setChecking] = useState(false)
  useEffect(() => { setBlocked(false) }, [form.phone, form.instagram])
  const e = effective(form)
  const price = calcPrice(form.service, e.length, form.removal, e.intensive)
  const price2027 = isNewPricing() ? null : calcPrice(form.service, e.length, form.removal, e.intensive, NEW_PRICES_FROM)
  const opts = form.service ? removalOptions(form.service) : []
  const problems = validate(form)
  const err = (id) => (tried ? problems.find((x) => x.id === id)?.msg : undefined)
  async function next() {
    if (problems.length) { setTried(true); scrollToFirst(problems.map((x) => x.id)); return }
    // blocked clients stop here, before picking a slot (the final booking step checks again)
    setChecking(true)
    const { data, error } = await supabase.rpc('booking_blocked', { p_phone: form.phone, p_ig: form.instagram })
    setChecking(false)
    if (!error && data === true) { setBlocked(true); return }
    onNext()
  }

  return (
    <div className="space-y-6 pb-4">
      <BackLink onClick={onBack}>Back</BackLink>
      <h1 className="font-display text-3xl font-semibold">Book your appointment</h1>

      <section className="space-y-3">
        <h2 id="f-service" className="scroll-mt-24 font-display text-[1.45rem] italic text-rose">1. Choose your service</h2>
        <FieldError>{err('f-service')}</FieldError>
        <ServicePicker selected={form.service} onSelect={(k) => setForm({ ...form, service: k, length: '', removal: '', intensive: false })} />
        <button type="button" onClick={() => setRates(!rates)} className="min-h-11 text-sm font-semibold text-peach underline">
          {rates ? 'Hide rates' : 'View all rates'}
        </button>
        {rates && <RatesTable />}
      </section>

      {form.service && (
        <section className="space-y-3">
          <h2 className="font-display text-[1.45rem] italic text-rose">2. Your set</h2>
          <Card className="space-y-4">
            {e.ext && (
              <Field label="What length" id="f-length" error={err('f-length')}>
                <div className="grid grid-cols-3 gap-2">
                  {LENGTHS.map((l) => (
                    <button key={l} type="button" onClick={() => set('length', l)}
                      className={`min-h-12 rounded-xl border capitalize ${form.length === l ? 'border-cream bg-cream text-ink' : 'border-cream/25'}`}>{l}</button>
                  ))}
                </div>
              </Field>
            )}
            <Field label="If removal is needed" id="f-removal" error={err('f-removal')}>
              <Select value={form.removal} onChange={(v) => set('removal', v)} options={[
                { value: 'none', label: REMOVALS.none.label },
                ...['My Work', 'Foreign Removals'].flatMap((g) => opts.filter((k) => REMOVALS[k].group === g)
                  .map((k) => ({ value: k, label: REMOVALS[k].label, extra: `+${peso(REMOVALS[k].fee)}`, group: g }))),
              ]} />
              {form.removal === 'f_hard' && SHEET_MONTHS_LEFT && <span className="mt-1 block text-xs font-semibold text-peach">{F_HARD_NOTE}</span>}
              {form.removal === 'hard_full' && SHEET_MONTHS_LEFT && <span className="mt-1 block text-xs font-semibold text-peach">{HARD_FULL_NOTE}</span>}
              <span className="mt-1 block text-xs text-cream/60"><Rich text={REMOVAL_NOTE} /></span>
            </Field>
          </Card>
        </section>
      )}

      {form.service && (
        <section className="space-y-3">
          <h2 id="f-tier" className="scroll-mt-24 font-display text-[1.45rem] italic text-rose">3. Design tier level</h2>
          <p className="-mt-2 text-sm text-cream/80">Tiers are not about price. They’re about how intricate the design is. If you’re unsure which tier to pick, you can message <Rich text="@cappriccio.nails" /> on Instagram before booking.</p>
          <FieldError>{err('f-tier')}</FieldError>
          <TierPicker value={form.tier} onChange={(n) => set('tier', n)} />
          <p className="text-xs text-cream/70">{TIER_NOTE}</p>
          {e.canIntensive && (
            <label className="flex items-start gap-3 rounded-2xl border border-cream/20 p-3">
              <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-rose" checked={form.intensive} onChange={(ev) => set('intensive', ev.target.checked)} />
              <span className="text-sm">Add Intensive Manicure <span className="text-rose">(+{peso(INTENSIVE_FEE)})</span>
                <span className="mt-1 block text-xs text-cream/60"><Rich text={INTENSIVE_TEXT} /></span></span>
            </label>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-[1.45rem] italic text-rose">{form.service ? '4' : '2'}. Your details</h2>
        <Card className="space-y-3">
          <Field label="Name" id="f-name" error={err('f-name')}><input className={inputCls} value={form.full_name} onChange={(ev) => set('full_name', ev.target.value)} autoComplete="name" /></Field>
          <Field label="Instagram handle" id="f-ig" error={err('f-ig')}><input className={inputCls} value={form.instagram} onChange={(ev) => set('instagram', ev.target.value)} autoCapitalize="none" placeholder="@yourname" /></Field>
          <Field label="Phone number" id="f-phone" error={err('f-phone')}><input className={inputCls} inputMode="tel" value={form.phone} onChange={(ev) => set('phone', ev.target.value)} autoComplete="tel" placeholder="09XX XXX XXXX" /></Field>
          <Field label="Age" id="f-age" error={err('f-age')}><input className={inputCls} inputMode="numeric" value={form.age} onChange={(ev) => set('age', ev.target.value.replace(/\D/g, '').slice(0, 2))} /></Field>
        </Card>
      </section>

      <div className="sticky bottom-3 space-y-2 rounded-2xl border border-cream/10 bg-ink/95 p-3 shadow-lg backdrop-blur">
        {price != null && (
          <div className="text-sm">
            <button type="button" aria-expanded={breakdown} onClick={() => setBreakdown(!breakdown)} className="flex w-full items-center justify-between text-left">
              <span className="flex items-center gap-1.5 text-cream/70">Estimated base total
                <span className="flex items-center gap-0.5 text-xs text-cream/50">{breakdown ? 'hide' : 'see breakdown'}<Chevron open={breakdown} className="!size-3.5" /></span>
              </span>
              <span className="font-display text-2xl font-semibold text-rose">{peso(price)}</span>
            </button>
            {price2027 != null && price2027 !== price && <p className="text-right text-xs text-peach">For appointments from January 2027: {peso(price2027)}</p>}
            <Reveal open={breakdown}>
              <div className="mt-1 space-y-0.5 text-xs text-cream/70">
                {priceBreakdown(form.service, e.length, form.removal, e.intensive).map((l) => (
                  <div key={l.label} className="flex justify-between"><span>{l.label}</span><span>{peso(l.amount)}</span></div>
                ))}
              </div>
            </Reveal>
          </div>
        )}
        {tried && <FormAlert items={[...new Set(problems.map((x) => x.label))]} />}
        {blocked && <p role="alert" className="rounded-xl border border-red-300/30 bg-red-500/10 p-3 text-sm text-red-200">Sorry, you’ve been restricted from booking due to previous records. If you think this is a mistake, please message @cappriccio.nails on Instagram.</p>}
        <Btn className="w-full" disabled={checking || blocked} onClick={next}>{checking ? 'Checking…' : 'Choose date & time'}</Btn>
      </div>
    </div>
  )
}

function SlotStep({ form, pick, setPick, onNext, onBack }) {
  const [slots, setSlots] = useState(null)
  const [err, setErr] = useState('')
  const [month, setMonth] = useState(startOfMonth(new Date()))
  const [day, setDay] = useState(pick?.date || null)
  const [pickErr, setPickErr] = useState('')

  async function load() {
    setErr('')
    const { data, error } = await supabase.rpc('get_slots', { p_service: form.service, p_tier: Number(form.tier), p_removal: form.removal })
    if (error) return setErr('Could not load the schedule. Please try again.')
    setSlots(data)
    if (data.length && !pick) setMonth(startOfMonth(parseISO(data[0].slot_date)))
  }
  useEffect(() => {
    load()
    const id = setInterval(load, 30000)
    const f = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', f)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, []) // eslint-disable-line

  // Bookable days (with their times) vs. days the nailtech hid that are coming up ("soon", no times)
  const byDate = useMemo(() => {
    const m = {}
    ;(slots || []).filter((s) => !s.state.startsWith('soon')).forEach((s) => (m[s.slot_date] ||= []).push(s))
    return m
  }, [slots])
  const soonDays = useMemo(() => new Set((slots || []).filter((s) => s.state === 'soon').map((s) => s.slot_date)), [slots])
  const soonMonths = useMemo(() => new Set((slots || []).filter((s) => s.state === 'soon_month').map((s) => s.slot_date.slice(0, 7))), [slots])
  // A whole week she hid (no open days in it at all), or a whole future month she hid, shows "Available soon"
  const weekBanner = (keys) => (
    (keys.length && soonMonths.has(keys[0].slice(0, 7))) || (keys.some((k) => soonDays.has(k)) && !keys.some((k) => byDate[k]))
      ? 'Available soon' : null)

  return (
    <div className="space-y-4">
      <BackLink onClick={onBack}>Back</BackLink>
      <h1 className="font-display text-3xl font-semibold">Pick a date & time</h1>
      <ErrorText>{err}</ErrorText>
      {!slots && !err && <Skeleton lines={4} />}
      {slots && (
        <>
          <Card>
            <Calendar
              month={month} onMonth={setMonth} selected={day} onSelect={(d) => { setDay(d); setPick(null); setPickErr('') }}
              isDisabled={(k) => !byDate[k]}
              weekBanner={weekBanner}
              badge={(k, sel) => {
                const l = byDate[k]; if (!l) return null
                const n = l.filter((s) => s.state === 'available').length
                const cls = sel ? 'text-ink' : n ? 'text-rose' : 'text-cream/40'
                return <span className={cls}>{n ? `${n} open` : l.some((s) => s.state === 'taken') ? 'full' : '—'}</span>
              }}
            />
            {!slots.some((x) => x.state === 'available') && <div className="pt-3"><EmptyState icon="☾" title="No slots available right now">{slots.some((x) => x.state.startsWith('soon')) ? 'More slots are available soon.' : slots.some((x) => x.state === 'taken') && slots.every((x) => x.state === 'taken') ? 'All the open slots are booked.' : 'There are no open slots for this service right now.'} Please check back another time.</EmptyState></div>}
          </Card>
          {day && byDate[day] && (
            <Card className="space-y-2">
              <h2 className="font-semibold text-peach">{fmtDate(day)}</h2>
              {byDate[day].map((s) => {
                const chosen = pick?.date === day && pick?.time === s.slot_time
                const free = s.state === 'available'
                return (
                  <button key={s.slot_time} disabled={!free} onClick={() => { setPick({ date: day, time: s.slot_time }); setPickErr('') }}
                    className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-4 text-left
                      ${chosen ? 'border-cream bg-cream text-ink' : free ? 'border-cream/25 hover:bg-cream/10' : 'border-cream/10 text-cream/35'}`}>
                    <span className={`font-semibold ${s.state === 'taken' ? 'line-through' : ''}`}>{fmtTime(s.slot_time)}</span>
                    <span className="text-xs">{chosen ? 'Selected' : free ? 'Open' : s.state === 'taken' ? 'Booked' : 'Not available for your service'}</span>
                  </button>
                )
              })}
            </Card>
          )}
          <p className="text-xs text-cream/60">Available times depend on the service, length, removal and tier you chose. Slots are first come, first served.</p>
          <FormAlert items={pickErr ? [pickErr] : []} />
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <Btn variant="ghost" onClick={load}>Refresh</Btn>
            <Btn onClick={() => (pick ? onNext() : setPickErr(day ? 'an open time on that date' : 'a date and an open time'))}>Review booking</Btn>
          </div>
        </>
      )}
    </div>
  )
}

function Review({ form, pick, onBack, onTaken, policyVersion }) {
  const nav = useNavigate()
  const e = effective(form)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const price = calcPrice(form.service, e.length, form.removal, e.intensive, pick.date)

  async function submit() {
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('create_booking', {
      p_name: form.full_name.trim(), p_ig: cleanIg(form.instagram), p_phone: cleanPhone(form.phone), p_age: Number(form.age),
      p_service: form.service, p_length: e.length, p_removal: form.removal, p_tier: Number(form.tier), p_intensive: e.intensive,
      p_date: pick.date, p_time: pick.time, p_policy_version: policyVersion,
    })
    setBusy(false)
    if (error) {
      const m = error.message || ''
      if (m.includes('SLOT_TAKEN') || m.includes('SLOT_UNAVAILABLE')) { setErr('Sorry, that slot was just taken. Please pick another one.'); return setTimeout(onTaken, 1800) }
      if (m.includes('BLOCKED')) return setErr('Sorry, you’ve been restricted from booking due to previous records. If you think this is a mistake, please message @cappriccio.nails on Instagram.')
      if (m.includes('TOO_MANY_PENDING')) return setErr('You already have 2 bookings waiting for payment or confirmation. Please pay for those first, or message @cappriccio.nails.')
      return setErr('Something went wrong. Please check your details and try again.')
    }
    localStorage.setItem('cpn_booking', JSON.stringify({ code: data, phone: cleanPhone(form.phone) }))
    nav('/my-booking', { state: { justBooked: true } })
  }

  const rows = [
    ['Name', form.full_name], ['Instagram handle', cleanIg(form.instagram)], ['Phone number', form.phone], ['Age', form.age],
    ['Service', SERVICES[form.service].label + (e.length ? ` (${e.length})` : '')],
    ['Removal', REMOVALS[form.removal].label], ['Design tier level', `Tier ${form.tier}`],
    ...(e.intensive ? [['Add-on', 'Intensive Manicure']] : []),
  ]
  return (
    <div className="space-y-4">
      <BackLink onClick={onBack}>Back</BackLink>
      <h1 className="font-display text-3xl font-semibold">Review & reserve</h1>
      <Card className="space-y-1 text-sm">
        <div className="mb-2 rounded-xl bg-rose/15 p-3 text-center">
          <div className="font-display text-2xl font-semibold text-rose">{fmtDate(pick.date)} · {fmtTime(pick.time)}</div>
        </div>
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><span className="text-cream/60">{k}</span><span className="text-right">{v}</span></div>)}
        <div className="mt-1 space-y-1 border-t border-cream/10 pt-2">
          {priceBreakdown(form.service, e.length, form.removal, e.intensive, pick.date).map((l) => (
            <div key={l.label} className="flex justify-between gap-3 text-cream/70"><span>{l.label}</span><span>{peso(l.amount)}</span></div>
          ))}
        </div>
        <div className="flex justify-between border-t border-cream/10 pt-2 font-semibold"><span>Estimated base total</span><span className="text-rose">{peso(price)}</span></div>
        <p className="text-xs text-cream/50">Final price depends on your exact design.</p>
      </Card>
      <Card className="space-y-2 text-[13px]">
        <p><Rich text="!!NO DOWNPAYMENT = NO APPOINTMENT.!! **Down payment must be paid strictly within 12 hours of booking.**" /> Your 12 hours start the moment you reserve. Upload your receipt on the next page.</p>
        <p><Rich text={AFTER_RESERVE} /></p>
      </Card>
      <ErrorText>{err}</ErrorText>
      <Btn className="w-full" disabled={busy} onClick={submit}>{busy ? 'Reserving…' : 'Reserve this slot'}</Btn>
    </div>
  )
}

export default function Book() {
  const nav = useNavigate()
  const cfg = usePublicSettings()
  const version = policyVersionFrom(cfg)
  const [step, setStep] = useState(null)
  const [full, setFull] = useState(null) // true = every published slot is booked (or none are published)
  const [soon, setSoon] = useState(false) // some hidden days are coming up ("Available soon")
  useEffect(() => {
    let alive = true
    supabase.rpc('get_slots', { p_service: 'biab', p_tier: 1, p_removal: 'none' }).then(({ data, error }) => {
      if (!alive) return
      setFull(!error && Array.isArray(data) && !data.some((x) => x.state === 'available' || x.state === 'unavailable'))
      setSoon(!error && Array.isArray(data) && data.some((x) => x.state.startsWith('soon')))
    }, () => alive && setFull(false))
    return () => { alive = false }
  }, [])
  useEffect(() => { if (cfg && full === false && step === null) setStep(policyAccepted(version) ? 'build' : 'policy') }, [cfg, full, step, version])
  const [form, setForm] = useState(EMPTY)
  const [pick, setPick] = useState(null)
  useEffect(() => {
    // braces on purpose: an effect must not return a value
    try { window.scrollTo(0, 0) } catch { /* ignore */ }
  }, [step])
  return (
    <Shell>
      {step === null && full !== true && <Skeleton lines={5} className="pt-6" />}
      {step === null && full === true && (
        <div className="space-y-4">
          <BackLink to="/">Back</BackLink>
          <EmptyState icon="☾" title="No slots available right now">
            {soon ? 'More slots are available soon.' : 'All the open slots are booked.'} Please check back another time.
          </EmptyState>
          <Btn as="a" href={IG_DM_URL} target="_blank" rel="noreferrer" variant="ghost" className="w-full gap-2"><IgIcon />Message {IG_HANDLE}</Btn>
        </div>
      )}
      {step === 'policy' && <PolicyGate policies={policiesFrom(cfg)} intro={POLICY_INTRO} onBack={<BackLink to="/">Back</BackLink>} onAgree={() => { savePolicyAccepted(version); setStep('build') }} />}
      {step === 'build' && <Build form={form} setForm={setForm} onBack={() => nav('/')} onNext={() => { setPick(null); setStep('slot') }} />}
      {step === 'slot' && <SlotStep form={form} pick={pick} setPick={setPick} onBack={() => setStep('build')} onNext={() => setStep('review')} />}
      {step === 'review' && <Review form={form} pick={pick} policyVersion={version} onBack={() => setStep('slot')} onTaken={() => { setPick(null); setStep('slot') }} />}
    </Shell>
  )
}
