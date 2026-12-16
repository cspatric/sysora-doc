import { repositoryName, site } from '../content/site'
import { useLocale } from '../i18n/useLocale'

export function Footer() {
  const { messages } = useLocale()

  return (
    <footer className="footer">
      <p>
        {messages.footerSnapshot(repositoryName, site.commit, site.license)}{' '}
        <a href={site.repository} target="_blank" rel="noreferrer noopener">
          GitHub
        </a>
      </p>
      <p>{messages.footerProposal}</p>
    </footer>
  )
}
