import { useEffect } from 'react'
import { normalizeSiteUrl } from '../config/seo.ts'
import { applyTags } from '../lib/head.ts'
import { seoTags, type PageSeo } from '../lib/seo.ts'

const SITE_URL = normalizeSiteUrl(import.meta.env.VITE_SITE_URL)

export function usePageSeo(seo: PageSeo | null): void {
  useEffect(() => {
    if (seo) applyTags(document, seoTags(seo, SITE_URL))
  }, [seo])
}
