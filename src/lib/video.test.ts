import { describe, expect, it } from 'vitest'
import { embedUrl, isPlayable, pickSource, type PresentationVideo } from './video'

describe('embedUrl', () => {
  it('builds a privacy friendly youtube url', () => {
    expect(embedUrl({ type: 'youtube', id: 'dQw4w9WgXcQ', start: 12.7 })).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&modestbranding=1&start=12',
    )
  })

  it('builds a vimeo url with the privacy hash', () => {
    expect(embedUrl({ type: 'vimeo', id: '123456789', hash: 'abc123def4' })).toBe(
      'https://player.vimeo.com/video/123456789?autoplay=1&dnt=1&h=abc123def4',
    )
  })

  it('rejects ids that are not ids so nothing odd reaches an iframe', () => {
    expect(embedUrl({ type: 'youtube', id: '"><script>' })).toBeNull()
    expect(embedUrl({ type: 'vimeo', id: 'abc' })).toBeNull()
    expect(embedUrl({ type: 'vimeo', id: '123456789', hash: 'not hex!' })).toBe('https://player.vimeo.com/video/123456789?autoplay=1&dnt=1')
  })

  it('has no embed for a local file', () => {
    expect(embedUrl({ type: 'file', src: '/video/presentation.mp4' })).toBeNull()
  })
})

describe('isPlayable', () => {
  it('needs a file path or a valid id', () => {
    expect(isPlayable({ type: 'file', src: '/video/presentation.mp4' })).toBe(true)
    expect(isPlayable({ type: 'file', src: '  ' })).toBe(false)
    expect(isPlayable({ type: 'youtube', id: 'short' })).toBe(false)
  })
})

describe('pickSource', () => {
  const video: PresentationVideo = {
    default: { type: 'file', src: '/video/en.mp4' },
    byLocale: { pt: { type: 'file', src: '/video/pt.mp4' } },
  }

  it('prefers the video of the locale and falls back to the default', () => {
    expect(pickSource(video, 'pt')).toEqual({ type: 'file', src: '/video/pt.mp4' })
    expect(pickSource(video, 'es')).toEqual({ type: 'file', src: '/video/en.mp4' })
  })

  it('returns nothing when no video is configured', () => {
    expect(pickSource(null, 'en')).toBeNull()
  })
})
