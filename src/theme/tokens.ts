export const palette = {
  // Fundos quase preto esverdeados (estilo banco digital premium)
  bgPrimary: '#050E0B',
  bgSecondary: '#081612',
  surface: '#0D1F19',
  surfaceElevated: '#122922',
  surfaceHighlight: '#18362C',
  surfaceBorder: 'rgba(52, 211, 153, 0.14)',
  surfaceBorderStrong: 'rgba(52, 211, 153, 0.28)',

  // Degradês Verde-Esmeralda
  emeraldLight: '#34D399',
  emeraldBright: '#10B981',
  emeraldCore: '#059669',
  emeraldDeep: '#047857',
  emeraldDark: '#064E3B',
  emeraldNight: '#022C22',

  // Caixinhas translúcidas (Glassmorphism sobre o cartão de saldo)
  glassBg: 'rgba(255, 255, 255, 0.13)',
  glassBgStrong: 'rgba(255, 255, 255, 0.20)',
  glassBorder: 'rgba(255, 255, 255, 0.22)',
  darkGlassBg: 'rgba(5, 14, 11, 0.78)',

  // Tipografia
  textPrimary: '#FFFFFF',
  textSecondary: '#D1FAE5',
  textMuted: '#86A89B',
  textSubtle: '#58786C',
  textOnEmerald: '#FFFFFF',

  // Estados Semânticos Financeiros
  income: '#34D399',
  incomeBg: 'rgba(52, 211, 153, 0.14)',
  expense: '#FB7185',
  expenseBg: 'rgba(251, 113, 133, 0.14)',
  warning: '#FBBF24',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  danger: '#EF4444',
  dangerBg: 'rgba(239, 68, 68, 0.16)',
  info: '#38BDF8',
  infoBg: 'rgba(56, 189, 248, 0.14)',
} as const;

export const gradients = {
  balanceCard: ['#10B981', '#059669', '#064E3B'] as const,
  fabButton: ['#34D399', '#10B981', '#059669'] as const,
  premiumCard: ['#065F46', '#047857', '#022C22'] as const,
  darkSurface: ['#122922', '#0D1F19'] as const,
  dangerAlert: ['rgba(239, 68, 68, 0.24)', 'rgba(127, 29, 29, 0.32)'] as const,
};

export const radii = {
  xs: 10,
  sm: 14,
  md: 18,
  lg: 22,
  xl: 26,
  xxl: 30,
  pill: 999,
} as const;

export const spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

export const typography = {
  fontFamily: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semiBold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
    extraBold: 'PlusJakartaSans_800ExtraBold',
  },
  sizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 20,
    xxl: 26,
    hero: 34,
  },
} as const;

export const shadows = {
  emeraldGlow: {
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 10,
  },
  fabGlow: {
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.42,
    shadowRadius: 16,
    elevation: 12,
  },
  softCard: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
} as const;
