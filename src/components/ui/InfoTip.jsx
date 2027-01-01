import { CircleHelp } from 'lucide-react'

/**
 * Unobtrusive "?" tooltip that appears on hover or keyboard focus.
 * Keeps institutional screens clutter-free while giving non-finance reviewers
 * instant plain-English definitions on demand.
 */
export default function InfoTip({ text, label = 'More info' }) {
  return (
    <span className="group/tip relative ml-1 inline-flex align-middle">
      <button
        type="button"
        aria-label={label}
        className="inline-flex text-ink/35 transition hover:text-cobalt focus:text-cobalt focus:outline-none"
      >
        <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-56 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-[11px] font-medium leading-4 text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {text}
      </span>
    </span>
  )
}
