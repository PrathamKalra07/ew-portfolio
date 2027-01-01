const messages = {
  quota_limited: 'The news provider reached its quota. Some recent stories may still be missing.',
  catching_up: 'Collection is catching up. More headlines may appear as saved pages are processed.',
  expired_window: 'Some older dates are outside the provider’s recovery window.',
}

export default function NewsCoverageNotice({ status }) {
  if (!messages[status]) return null
  return <p role="status" className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-900">{messages[status]}</p>
}
