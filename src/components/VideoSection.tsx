import { useState } from 'react'
import { presentationVideo } from '../config/video'
import { useLocale } from '../i18n/useLocale'
import { embedUrl, isPlayable, pickSource, type VideoSource } from '../lib/video'
import { Icon } from './Icon'

function Placeholder() {
  const { messages } = useLocale()

  return (
    <div className="video-frame is-placeholder">
      <span className="video-play" aria-hidden="true">
        <Icon name="play" size={26} />
      </span>
      <p className="video-placeholder-title">{messages.videoPlaceholderTitle}</p>
      <p className="video-placeholder-text">{messages.videoPlaceholderText}</p>
      {import.meta.env.DEV && (
        <p className="video-placeholder-hint">
          Set <code>presentationVideo</code> in <code>src/config/video.ts</code>
        </p>
      )}
    </div>
  )
}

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
  if (!url) return <Placeholder />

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
          <span className="video-placeholder-title">{messages.videoPlaceholderTitle}</span>
        </button>
      )}
    </div>
  )
}

export function VideoSection() {
  const { locale, messages } = useLocale()
  const source = pickSource(presentationVideo, locale)

  return (
    <section className="video-section showcase-card" aria-labelledby="video-heading">
      <h2 id="video-heading">{messages.videoHeading}</h2>
      {source && isPlayable(source) ? <Player key={JSON.stringify(source)} source={source} /> : <Placeholder />}
    </section>
  )
}
