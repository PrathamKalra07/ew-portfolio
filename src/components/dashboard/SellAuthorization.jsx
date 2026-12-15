import { useId, useState } from 'react'

export default function SellAuthorization({ required, onCompleted }) {
  const [helpOpen, setHelpOpen] = useState(false)
  const helpId = useId()

  return <section className="rounded-xl border border-cobalt/15 bg-cobalt/5 p-3" aria-label="DDPI authorization">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-xs font-bold">Sell authorization · DDPI preferred</h3>
      <div className="relative" onMouseEnter={() => setHelpOpen(true)} onMouseLeave={() => setHelpOpen(false)} onFocus={() => setHelpOpen(true)} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHelpOpen(false)
      }} onKeyDown={(event) => {
        if (event.key === 'Escape') { setHelpOpen(false); event.stopPropagation() }
      }}>
        <button type="button" aria-label="Help with DDPI authorization" aria-expanded={helpOpen} aria-controls={helpId} onClick={() => setHelpOpen(true)} className="grid h-7 w-7 place-items-center rounded-full border border-cobalt/20 text-xs font-bold text-cobalt focus-visible:outline focus-visible:outline-2">?</button>
        {helpOpen && <div id={helpId} className="absolute right-0 top-full z-20 w-64 max-w-[75vw] rounded-xl border border-ink/10 bg-white p-3 text-xs leading-5 text-ink/70 shadow-xl">
          <div className="flex items-center justify-between"><strong>About DDPI</strong><button type="button" aria-label="Close DDPI help" onClick={() => setHelpOpen(false)} className="px-2 text-lg">×</button></div>
          <p className="mt-2">DDPI (Demat Debit and Pledge Instruction) is an optional, limited and revocable mandate to Upstox that avoids routine daily TPIN authorization for delivery sells.</p>
          <p className="mt-2">Activate it in your Upstox account and wait for Upstox to confirm activation. It does not extend your API login session.</p>
          <p className="mt-2">If DDPI is already active, submit normally. Upstox validates authorization when you submit.</p>
        </div>}
      </div>
    </div>
    <p className="mt-1 text-xs text-ink/60">Activate DDPI once through Upstox for smoother delivery sells.</p>
    <a href="https://account.upstox.com/activate-ddpi" target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-xs font-semibold text-cobalt underline">Activate DDPI through Upstox ↗</a>
    {required && <button type="button" onClick={onCompleted} className="mt-3 block rounded-lg bg-cobalt px-3 py-2 text-xs font-bold text-white">DDPI active in Upstox — review again</button>}
  </section>
}
