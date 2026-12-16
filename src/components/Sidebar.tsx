import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { sections } from '../content/nav'
import { useLocale } from '../i18n/useLocale'
import { Icon } from './Icon'

const COLLAPSED_BY_DEFAULT = new Set(['Crates', 'Decisions'])

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { path, messages, localize, labelOf, sectionOf } = useLocale()
  const [overrides, setOverrides] = useState<Record<string, boolean>>({})
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    navRef.current?.querySelector('.nav-link.active')?.scrollIntoView({ block: 'nearest' })
  }, [path])

  return (
    <>
      <div className={`scrim${open ? ' is-visible' : ''}`} onClick={onClose} aria-hidden="true" />
      <nav ref={navRef} className={`sidebar${open ? ' is-open' : ''}`} aria-label={messages.navigationLabel}>
        <button type="button" className="icon-button sidebar-close" onClick={onClose} aria-label={messages.closeNavigation}>
          <Icon name="close" size={22} />
        </button>
        {sections.map((section) => {
          const containsActive = section.items.some((item) => item.path === path)
          const expanded = overrides[section.title] ?? (containsActive || !COLLAPSED_BY_DEFAULT.has(section.title))
          const listId = `nav-${section.title.toLowerCase().replace(/\s+/g, '-')}`
          return (
            <div className="nav-section" key={section.title}>
              <button
                type="button"
                className="nav-title"
                aria-expanded={expanded}
                aria-controls={listId}
                onClick={() => setOverrides((previous) => ({ ...previous, [section.title]: !expanded }))}
              >
                <span>{sectionOf(section)}</span>
                <Icon name="chevron" size={18} className={expanded ? 'chevron is-expanded' : 'chevron'} />
              </button>
              {expanded && (
                <ul id={listId}>
                  {section.items.map((item) => (
                    <li key={item.source}>
                      <NavLink
                        to={localize(item.path)}
                        end
                        className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                        onClick={onClose}
                      >
                        {labelOf(item)}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </nav>
    </>
  )
}
