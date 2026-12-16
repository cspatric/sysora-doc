import { mark } from '../brand/mark'

interface LogoProps {
  size?: number
  title?: string
}

export function Logo({ size = 28, title }: LogoProps) {
  const described = title !== undefined
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${mark.size} ${mark.size}`}
      role={described ? 'img' : undefined}
      aria-label={title}
      aria-hidden={described ? undefined : true}
      focusable="false"
    >
      <path d={mark.body} fill="currentColor" />
      <circle cx={mark.head.cx} cy={mark.head.cy} r={mark.head.r} fill="var(--brand)" />
    </svg>
  )
}
