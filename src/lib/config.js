// ---- Business constants. Change things here, not all over the app. ----
export const IG_URL = 'https://www.instagram.com/cappriccio.nails'
export const IG_DM_URL = 'https://ig.me/m/cappriccio.nails'
export const IG_HANDLE = '@cappriccio.nails'
export const CANCEL_CUTOFF_HOURS = 72 // client can self-cancel only if MORE than this many hours remain

export const SERVICES = {
  biab:     { label: 'BIAB (Builder In A Bottle)', short: 'BIAB',          group: 'Structured Manicure types', ext: false },
  hardgel:  { label: 'Hard Gel Overlay',           short: 'Hard Gel Mani', group: 'Structured Manicure types', ext: false },
  softgel:  { label: 'Soft Gel Extensions',        short: 'Soft Gel Ext',  group: 'Nail Extensions',           ext: true },
  hardgele: { label: 'Hard Gel Extensions',        short: 'Hard Gel Ext',  group: 'Nail Extensions',           ext: true },
}
export const LENGTHS = ['short', 'medium', 'long']

// Names follow the doc's Rates table. group = the heading used in the removal dropdown.
export const REMOVALS = {
  none:   { label: 'No removal',                         fee: 0,   group: null },
  fill:   { label: 'Structured Manicure Fill*',          fee: 80,  group: 'My Work' },
  soft:   { label: 'Soft Gel removal w/ new set',        fee: 100, group: 'My Work' },
  hard_full: { label: 'Hard Gel full removal',           fee: 200, group: 'My Work' }, // any service
  biab_full: { label: 'BIAB full removal',               fee: 100, group: 'My Work' }, // extensions only
  f_soft: { label: 'Foreign Soft Gel removal w/new set', fee: 200, group: 'Foreign Removals' },
  f_hard: { label: 'Foreign Hard gel removal w/new set', fee: 300, group: 'Foreign Removals' },
}

export const INTENSIVE_FEE = 300
const BASE_2026 = {
  biab: 550,
  hardgel: 590,
  softgel:  { short: 580, medium: 620, long: 650 },
  hardgele: { short: 650, medium: 700, long: 750 },
}
// ---- New rates for appointments from January 2027 (her price-increase announcement) ----
// Must match calc_price_2027() in the database (supabase/20_prices_2027.sql)
export const NEW_PRICES_FROM = '2027-01-01'
const BASE_2027 = {
  biab: 620,
  hardgel: 690,
  softgel:  { short: 680, medium: 720, long: 800 },
  hardgele: { short: 720, medium: 800, long: 860 },
}
const FEES_2027 = { fill: 100, soft: 120, f_soft: 250 } // other removals keep their price
// today in Manila, as yyyy-mm-dd
const todayPH = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10)
// The new prices are what clients see everywhere. Only an appointment that is already
// dated before January 2027 (the December slots) is charged the old prices.
export const isNewPricing = (date) => !date || date >= NEW_PRICES_FROM
export const oldPricesStillUsed = () => todayPH() < NEW_PRICES_FROM // December slots still bookable
const baseFor = (date) => (isNewPricing(date) ? BASE_2027 : BASE_2026)
export const removalFee = (removal, date) => (isNewPricing(date) && FEES_2027[removal] != null ? FEES_2027[removal] : REMOVALS[removal]?.fee || 0)

// Which removals each service can pick (must match removal_ok() in the database):
//  - Structured fill: BIAB / Hard Gel mani only
//  - Hard Gel full removal: any service
//  - BIAB full removal: Soft Gel / Hard Gel Extensions only
const ONLY_FOR = { fill: ['biab', 'hardgel'], biab_full: ['softgel', 'hardgele'] }
export const removalOk = (service, removal) => !ONLY_FOR[removal] || ONLY_FOR[removal].includes(service)
export const removalOptions = (service) => Object.keys(REMOVALS).filter((k) => removalOk(service, k))

// Intensive manicure conditions (Booking doc "CONDITIONS")
export function intensiveAllowed(service, tier, removal) {
  tier = Number(tier)
  if (['biab', 'hardgel'].includes(service)) return tier === 1 || (tier === 2 && removal === 'none')
  if (['softgel', 'hardgele'].includes(service)) return tier === 1 && removal === 'none'
  return false
}

// Must match calc_price() in the database
// date = appointment date (yyyy-mm-dd); leave out when not picked yet
export function calcPrice(service, length, removal, intensive, date) {
  if (!service || !removal) return null
  const b = baseFor(date)[service]
  const base = typeof b === 'number' ? b : b?.[length]
  if (base == null) return null
  return base + removalFee(removal, date) + (intensive ? INTENSIVE_FEE : 0)
}

// Line-by-line estimate shown to clients: [{ label, amount }]
export function priceBreakdown(service, length, removal, intensive, date) {
  if (!service) return []
  const b = baseFor(date)[service]
  const base = typeof b === 'number' ? b : b?.[length]
  const out = []
  if (base != null) out.push({ label: SERVICES[service].label + (typeof b === 'number' || !length ? '' : ` (${length})`), amount: base })
  if (removal && removalFee(removal, date)) out.push({ label: REMOVALS[removal].label.replace(/\*$/, ''), amount: removalFee(removal, date) })
  if (intensive) out.push({ label: 'Intensive Manicure', amount: INTENSIVE_FEE })
  return out
}

export const STATUS = {
  awaiting_payment:  { label: 'Awaiting downpayment', cls: 'bg-peach/10 text-peach border-peach/40' },
  payment_submitted: { label: 'Pending confirmation',    cls: 'bg-rose/15 text-rose border-rose/50' },
  confirmed:         { label: 'Approved',            cls: 'bg-cream/15 text-cream border-cream/40' },
  completed:         { label: 'Completed',            cls: 'bg-cream/10 text-cream/80 border-cream/30' },
  cancelled:         { label: 'Cancelled',            cls: 'bg-red-400/15 text-red-200 border-red-300/30' },
  rejected:          { label: 'Rejected',             cls: 'bg-red-400/15 text-red-200 border-red-300/30' },
  expired:           { label: 'Expired',              cls: 'bg-cream/5 text-cream/60 border-cream/20' },
  no_show:           { label: 'No show',              cls: 'bg-red-400/15 text-red-200 border-red-300/30' },
}
export const ACTIVE = ['awaiting_payment', 'payment_submitted', 'confirmed']

// "Active" tab: bookings still in progress
export const ACTIVE_FILTERS = [
  ['payment_submitted', 'Pending', ['payment_submitted']],
  ['awaiting_payment', 'Unpaid', ['awaiting_payment']],
  ['confirmed', 'Confirmed', ['confirmed']],
]
// "History" tab: post-appointment results only
export const HISTORY_FILTERS = [
  ['all', 'All', ['completed', 'cancelled', 'rejected', 'expired', 'no_show']],
  ['completed', 'Completed', ['completed']],
  ['cancelled', 'Cancelled', ['cancelled']],
  ['rejected', 'Rejected', ['rejected']],
  ['expired', 'Expired', ['expired']],
  ['no_show', 'No show', ['no_show']],
]
export const FINISHED = ['completed', 'cancelled', 'rejected', 'expired', 'no_show']

export const ALL_TIMES = ['09:00', '11:00', '12:00', '13:00', '14:30', '16:00', '17:00']
export const RULESET_LABEL = {
  sheet: 'Service rules from the sheet',
  nov_test: 'November test run (tier does not limit times)',
  simple: '1 PM: no removals · other times: anything',
}
export const TIER_COUNT = 4
