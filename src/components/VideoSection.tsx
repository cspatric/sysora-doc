import { useState } from 'react'
import { presentationVideo } from '../config/video'
import { useLocale } from '../i18n/useLocale'
import { embedUrl, isPlayable, pickSource, type VideoSource } from '../lib/video'
import { Icon } from './Icon'

function Player({ source }: { source: VideoSource }) {
  const { messages } = useLocale()
  const [started, setStarted] = useState(false)

  if (source.type === 'file') {
    return (
      <div className="video-frame">
        <video controls preload="metadata" playsInline poster={source.poster}>
          <source src={source.src} type={source.mimeType} />
          {source.captions?.map((caption) => (
            <track key={caption.src} kind="captions" src={caption.src} srcLang={caption.lang} label={caption.label} default={caption.default} />
          ))}
          {messages.videoUnsupported}
        </video>
      </div>
    )
  }

  const url = embedUrl(source)
  if (!url) return null

  return (
    <div className="video-frame">
      {started ? (
        <iframe
          src={url}
          title={messages.videoFrameTitle}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button type="button" className="video-facade" onClick={() => setStarted(true)} aria-label={messages.videoPlay}>
          <span className="video-play">
            <Icon name="play" size={26} />
          </span>
          <span className="video-title">{messages.videoTitle}</span>
        </button>
      )}
    </div>
  )
}

export function VideoSection() {
  const { locale, messages } = useLocale()
  const source = pickSource(presentationVideo, locale)
  if (!source || !isPlayable(source)) return null

  return (
    <section className="video-section" aria-label={messages.videoFrameTitle}>
      <Player key={JSON.stringify(source)} source={source} />
    </section>
  )
}
