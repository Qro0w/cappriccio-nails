import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import img from '../assets/announcement-2027.webp'

// Her price-increase announcement (January 2027). Shown once when a client taps
// "Book an appointment", and any time from the landing page.
const SEEN_KEY = 'cpn_announce_2027_seen'
export const announcementSeen = () => { try { return localStorage.getItem(SEEN_KEY) === '1' } catch { return true } }
export const markAnnouncementSeen = () => { try { localStorage.setItem(SEEN_KEY, '1') } catch { /* private mode */ } }

const TEXT = 'A little announcement, Babes! ♡ First of all, thank you so much for continuously supporting my small business. I appreciate every single one of you who chooses to spend your time (and money hehe) with me. With that said, I’d like to let everyone know that there will be a slight price increase on my services effective January 2027. This wasn’t the easiest decision to make, and I hope you understand that as the cost of products, supplies, and running a small business continues to increase, I also have to make adjustments to keep things sustainable. Thank you for always understanding, supporting, and trusting me with your nails. I promise to continue giving love, care, and quality with every appointment. Love you all! ♡ — Fiona'

export default function Announcement({ open, onClose, onContinue }) {
  useEffect(() => {
    if (!open) return undefined
    const esc = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fade-in fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label="Announcement" onClick={(e) => e.stopPropagation()}
        className="rise-in relative flex max-h-[92dvh] w-full max-w-sm flex-col gap-3">
        <button onClick={onClose} aria-label="Close"
          className="absolute -top-1 right-0 z-10 flex size-11 items-center justify-center rounded-full bg-black/50 text-xl text-cream/90">✕</button>
        <div className="min-h-0 overflow-y-auto overscroll-contain rounded-[24px] border border-cream/15 shadow-2xl">
          <img src={img} alt={TEXT} className="block h-auto w-full" />
        </div>
        {onContinue && (
          <button onClick={onContinue}
            className="min-h-12 w-full shrink-0 rounded-full bg-cream font-display text-[1.05rem] font-medium text-ink">Continue to booking</button>
        )}
      </div>
    </div>,
    document.body,
  )
}
