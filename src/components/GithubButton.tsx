import { site } from '../content/site'
import { useStars } from '../hooks/useStars'
import { useLocale } from '../i18n/useLocale'
import { formatCount } from '../lib/stars'
import { Icon } from './Icon'

export function GithubButton() {
  const { messages } = useLocale()
  const stars = useStars(site.repository)
  const label = stars === null ? 'GitHub' : messages.githubStars(formatCount(stars))

  return (
    <a className="github-button" href={site.repository} target="_blank" rel="noreferrer noopener" aria-label={label} title={label}>
      <Icon name="github" size={18} />
      <span className="github-label">GitHub</span>
      {stars !== null && (
        <span className="github-stars">
          <Icon name="star" size={14} />
          {formatCount(stars)}
        </span>
      )}
    </a>
  )
}
