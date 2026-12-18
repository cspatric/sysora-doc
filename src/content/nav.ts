import { createNavigation } from './navigation'
import { site } from './site'

export type { NavItem, NavSection } from './navigation'

const navigation = createNavigation(site.pages)

export const { sections, pages, pageByPath, pageBySource, routesBySource, findPage, legacyPath, neighbours } = navigation
