/** A house with a marigold door: coming home. */
export function BrandMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#1b5746" />
      <path d="M7.5 15.6 16 8.5l8.5 7.1V24a1.2 1.2 0 0 1-1.2 1.2H8.7A1.2 1.2 0 0 1 7.5 24z" fill="#fbf7f0" />
      <path d="M13.6 18.6a2.4 2.4 0 0 1 4.8 0v6.6h-4.8z" fill="#e8a33d" />
    </svg>
  )
}
