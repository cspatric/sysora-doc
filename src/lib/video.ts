import type { Locale } from '../i18n/locales'

export interface Caption {
  lang: string
  label: string
  src: string
  default?: boolean
}

export type VideoSource =
  | { type: 'file'; src: string; poster?: string; mimeType?: string; captions?: Caption[] }
  | { type: 'youtube'; id: string; start?: number }
  | { type: 'vimeo'; id: string; hash?: string }

export interface PresentationVideo {
  default: VideoSource
  byLocale?: Partial<Record<Locale, VideoSource>>
}

const YOUTUBE_ID = /^[\w-]{11}$/
const VIMEO_ID = /^\d{6,}$/
const VIMEO_HASH = /^[a-f0-9]{6,}$/i

export function pickSource(video: PresentationVideo | null, locale: Locale): VideoSource | null {
  if (!video) return null
  return video.byLocale?.[locale] ?? video.default
}

export function embedUrl(source: VideoSource): string | null {
  if (source.type === 'youtube') {
    if (!YOUTUBE_ID.test(source.id)) return null
    const start = source.start && source.start > 0 ? `&start=${Math.floor(source.start)}` : ''
    return `https://www.youtube-nocookie.com/embed/${source.id}?autoplay=1&rel=0&modestbranding=1${start}`
  }
  if (source.type === 'vimeo') {
    if (!VIMEO_ID.test(source.id)) return null
    const hash = source.hash && VIMEO_HASH.test(source.hash) ? `&h=${source.hash}` : ''
    return `https://player.vimeo.com/video/${source.id}?autoplay=1&dnt=1${hash}`
  }
  return null
}

export function isPlayable(source: VideoSource): boolean {
  return source.type === 'file' ? source.src.trim() !== '' : embedUrl(source) !== null
}
