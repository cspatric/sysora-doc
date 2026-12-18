export type DiagramTheme = 'light' | 'dark'

export const FONT = '"Instrument Sans", ui-sans-serif, system-ui, sans-serif'

const TEXT: Record<DiagramTheme, string> = { light: '#171717', dark: '#fafafa' }

export const PALETTES: Record<DiagramTheme, Record<string, string>> = {
  light: {
    primaryColor: '#e6e6e6',
    primaryBorderColor: '#e6e6e6',
    primaryTextColor: TEXT.light,
    secondaryColor: '#dcdcdc',
    tertiaryColor: '#ffffff',
    lineColor: '#737373',
    textColor: TEXT.light,
    clusterBkg: '#efefef',
    clusterBorder: '#efefef',
    edgeLabelBackground: '#f5f5f5',
  },
  dark: {
    primaryColor: '#303030',
    primaryBorderColor: '#303030',
    primaryTextColor: TEXT.dark,
    secondaryColor: '#3a3a3a',
    tertiaryColor: '#0a0a0a',
    lineColor: '#a3a3a3',
    textColor: TEXT.dark,
    clusterBkg: '#232323',
    clusterBorder: '#232323',
    edgeLabelBackground: '#191919',
  },
}

export const INKS = { dark: TEXT.light, light: TEXT.dark }

export const ACCENT_FILLS: Record<DiagramTheme, string> = { light: '#c4ebd1', dark: '#17452b' }
