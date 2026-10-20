export const PolarisTokens = {
  colors: {
    surfacePrimary: '#ffffff',
    surfaceSecondary: '#f6f6f7',
    surfaceTertiary: '#f1f2f3',
    surfaceHover: '#f1f2f4',
    surfaceActive: '#e4e5e7',
    surfaceSelected: '#edeeef',
    
    actionPrimary: '#008060',
    actionPrimaryHover: '#006e52',
    actionPrimaryActive: '#005e46',
    actionCritical: '#d82c0d',
    actionCriticalHover: '#bc2200',
    focusRing: '#458fff',
    
    textPrimary: '#202223',
    textSecondary: '#6d7175',
    textDisabled: '#8c9196',
    textCritical: '#d72c0d',
    textOnPrimary: '#ffffff',
    
    statusSuccessBg: '#aee9d1',
    statusSuccessText: '#005e46',
    statusAttentionBg: '#ffd79d',
    statusAttentionText: '#5c3b00',
    statusCriticalBg: '#fed3d3',
    statusCriticalText: '#8a1f11',
    statusInfoBg: '#e0f5f5',
    statusInfoText: '#005858',
    
    borderSubdued: '#e1e3e5',
    borderDefault: '#c9cccf',
    borderHover: '#8c9196',
  },
  radii: {
    card: '8px',
    button: '4px',
    badge: '12px',
    popover: '8px',
  },
  shadows: {
    level1: '0 1px 0 rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(63, 63, 68, 0.05)',
    level2: '0 3px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
    level3: '0 4px 12px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(63, 63, 68, 0.05)',
    toast: '0 10px 25px rgba(0, 0, 0, 0.2), 0 0 0 1px rgba(0, 0, 0, 0.1)',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    base: '16px',
    lg: '20px',
    xl: '24px',
    xxl: '32px',
  },
  typography: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  }
} as const;
