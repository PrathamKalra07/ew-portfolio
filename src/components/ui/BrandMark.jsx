const LOGO_SRC = '/brand/smartnifty-logo-modern-v2.png'

export default function BrandMark({ compact = false }) {
  if (compact) {
    return (
      <span className="block h-11 w-12 overflow-hidden" aria-label="SmartNifty">
        <img
          src={LOGO_SRC}
          alt=""
          className="h-full w-[176px] max-w-none object-contain object-left"
        />
      </span>
    )
  }

  return (
    <img
      src={LOGO_SRC}
      alt="SmartNifty"
      className="block h-auto w-[190px] max-w-full"
    />
  )
}
