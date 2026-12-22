import { describe, expect, it } from 'vitest'
import { dashboardLogos } from './dashboards.ts'

describe('dashboardLogos', () => {
  it('names each tool once', () => {
    const names = dashboardLogos.map((logo) => logo.name)
    expect(new Set(names).size).toBe(names.length)
  })

  it('draws each tool as a path on the 24 by 24 grid', () => {
    for (const logo of dashboardLogos) {
      expect(logo.path).toMatch(/^M[\d.\s-]/)
      expect(logo.path.length).toBeGreaterThan(200)
    }
  })

  it('marks only the tools without a built integration as planned', () => {
    expect(dashboardLogos.filter((logo) => logo.planned).map((logo) => logo.name)).toEqual(['OpenTelemetry'])
    expect(dashboardLogos.some((logo) => !logo.planned)).toBe(true)
  })
})
