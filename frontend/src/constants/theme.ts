// Athletic Insights Design System - Dark AMOLED Theme

export const colors = {
  // Backgrounds
  background: '#000000',
  surface: '#0A0A0A',
  card: '#111111',
  border: '#1a1a1a',
  
  // Primary
  primary: '#FF6B35',
  primaryGradientEnd: '#FF8C5A',
  
  // Status
  success: '#4CAF50',
  info: '#2196F3',
  warning: '#FFC107',
  error: '#F44336',
  
  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  textMuted: '#666666',
  
  // QC Grades
  gradeA: '#4CAF50',
  gradeB: '#8BC34A',
  gradeC: '#FFC107',
  gradeD: '#F44336',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const typography = {
  h1: {
    fontSize: 22,
    fontWeight: '700' as const,
  },
  h2: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  h3: {
    fontSize: 14,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
  small: {
    fontSize: 11,
    fontWeight: '500' as const,
  },
};

export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 4,
  },
};
