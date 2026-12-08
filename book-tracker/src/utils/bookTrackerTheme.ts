import type { CSSProperties } from 'react';
import {
  isDarkThemeFamily,
  type AppTheme,
  type CustomThemeConfig,
} from '../../../src/types/theme';

export interface BookTrackerThemeTokens {
  isDark: boolean;
  vars: CSSProperties;
}

export function resolveBookTrackerTheme(
  activeTheme: AppTheme,
  customThemeConfig?: CustomThemeConfig
): BookTrackerThemeTokens {
  const isDark = isDarkThemeFamily(activeTheme, customThemeConfig);

  if (activeTheme === 'sakura') {
    return {
      isDark: false,
      vars: {
        '--bt-bg': '#F9F2EC',
        '--bt-bg-elevated': '#FFFDF9',
        '--bt-surface': '#FFFFFF',
        '--bt-surface-soft': '#F5ECE4',
        '--bt-surface-muted': '#EFE4DA',
        '--bt-wood': '#8E6240',
        '--bt-wood-mid': '#A87852',
        '--bt-wood-deep': '#6A462B',
        '--bt-wood-ledge': '#9A6D49',
        '--bt-bookcase-bg': '#EFE3D6',
        '--bt-bookcase-alcove': '#F7EFE7',
        '--bt-ink': '#362923',
        '--bt-ink-strong': '#261B16',
        '--bt-ink-muted': '#6D5B51',
        '--bt-border': 'rgba(130, 92, 64, 0.20)',
        '--bt-border-strong': 'rgba(130, 92, 64, 0.38)',
        '--bt-accent': '#C75B78',
        '--bt-accent-hover': '#B14764',
        '--bt-accent-soft': 'rgba(199, 91, 120, 0.12)',
        '--bt-accent-ink': '#FFFFFF',
        '--bt-sage': '#5B7A62',
        '--bt-sage-soft': 'rgba(91, 122, 98, 0.14)',
        '--bt-gold': '#A97E3B',
        '--bt-gold-soft': 'rgba(169, 126, 59, 0.14)',
        '--bt-parchment': '#FAF3E6',
        '--bt-parchment-ink': '#34271D',
        '--bt-success': '#1E6F4B',
        '--bt-success-soft': 'rgba(30, 111, 75, 0.12)',
        '--bt-warning': '#925410',
        '--bt-warning-soft': 'rgba(180, 120, 32, 0.14)',
        '--bt-danger': '#B4232C',
        '--bt-danger-soft': 'rgba(180, 35, 44, 0.11)',
        '--bt-info': '#1E5E8A',
        '--bt-info-soft': 'rgba(30, 94, 138, 0.12)',
        '--bt-input-bg': '#FFFDF9',
        '--bt-header-bg': 'rgba(252, 247, 241, 0.96)',
        '--bt-scrim': 'rgba(48, 34, 28, 0.42)',
        '--bt-shadow': '0 14px 36px -14px rgba(72, 46, 30, 0.18)',
      } as CSSProperties,
    };
  }

  if (activeTheme === 'autumn') {
    return {
      isDark: false,
      vars: {
        '--bt-bg': '#F7F0E6',
        '--bt-bg-elevated': '#FFFBF5',
        '--bt-surface': '#FFFFFF',
        '--bt-surface-soft': '#F3E8D9',
        '--bt-surface-muted': '#EADAC5',
        '--bt-wood': '#855838',
        '--bt-wood-mid': '#9F6D48',
        '--bt-wood-deep': '#5E3B22',
        '--bt-wood-ledge': '#91603D',
        '--bt-bookcase-bg': '#EDE0CE',
        '--bt-bookcase-alcove': '#F6EDE1',
        '--bt-ink': '#36271C',
        '--bt-ink-strong': '#241810',
        '--bt-ink-muted': '#6E5847',
        '--bt-border': 'rgba(133, 88, 56, 0.22)',
        '--bt-border-strong': 'rgba(133, 88, 56, 0.40)',
        '--bt-accent': '#C2632A',
        '--bt-accent-hover': '#A9521E',
        '--bt-accent-soft': 'rgba(194, 99, 42, 0.12)',
        '--bt-accent-ink': '#FFFFFF',
        '--bt-sage': '#5E7558',
        '--bt-sage-soft': 'rgba(94, 117, 88, 0.14)',
        '--bt-gold': '#A97A32',
        '--bt-gold-soft': 'rgba(169, 122, 50, 0.14)',
        '--bt-parchment': '#FAF1E0',
        '--bt-parchment-ink': '#342416',
        '--bt-success': '#1E6F4B',
        '--bt-success-soft': 'rgba(30, 111, 75, 0.12)',
        '--bt-warning': '#925410',
        '--bt-warning-soft': 'rgba(180, 120, 32, 0.14)',
        '--bt-danger': '#B4232C',
        '--bt-danger-soft': 'rgba(180, 35, 44, 0.11)',
        '--bt-info': '#1E5E8A',
        '--bt-info-soft': 'rgba(30, 94, 138, 0.12)',
        '--bt-input-bg': '#FFFDF9',
        '--bt-header-bg': 'rgba(250, 243, 233, 0.96)',
        '--bt-scrim': 'rgba(42, 28, 18, 0.45)',
        '--bt-shadow': '0 14px 36px -14px rgba(68, 42, 24, 0.18)',
      } as CSSProperties,
    };
  }

  if (activeTheme === 'sunny' || activeTheme === 'cloudy' || activeTheme === 'light' || (activeTheme === 'custom' && !isDark)) {
    const customAccent = activeTheme === 'custom' && customThemeConfig?.primary ? customThemeConfig.primary : undefined;
    const accent =
      customAccent ||
      (activeTheme === 'sunny' ? '#2B7A9B' : activeTheme === 'cloudy' ? '#52687D' : '#657C6A');

    return {
      isDark: false,
      vars: {
        '--bt-bg': '#F6F2EB',
        '--bt-bg-elevated': '#FCF9F4',
        '--bt-surface': '#FFFFFF',
        '--bt-surface-soft': '#EFEAE2',
        '--bt-surface-muted': '#E5DFD5',
        '--bt-wood': '#825B3E',
        '--bt-wood-mid': '#9A7050',
        '--bt-wood-deep': '#5E3F29',
        '--bt-wood-ledge': '#8E6445',
        '--bt-bookcase-bg': '#EAE2D6',
        '--bt-bookcase-alcove': '#F5EFE7',
        '--bt-ink': '#2F2722',
        '--bt-ink-strong': '#1F1915',
        '--bt-ink-muted': '#685D55',
        '--bt-border': 'rgba(110, 86, 68, 0.20)',
        '--bt-border-strong': 'rgba(110, 86, 68, 0.36)',
        '--bt-accent': accent,
        '--bt-accent-hover': accent,
        '--bt-accent-soft': 'rgba(101, 124, 106, 0.13)',
        '--bt-accent-ink': '#FFFFFF',
        '--bt-sage': '#5B7A62',
        '--bt-sage-soft': 'rgba(91, 122, 98, 0.14)',
        '--bt-gold': '#A37B3D',
        '--bt-gold-soft': 'rgba(163, 123, 61, 0.14)',
        '--bt-parchment': '#F8F1E3',
        '--bt-parchment-ink': '#2E2318',
        '--bt-success': '#1E6F4B',
        '--bt-success-soft': 'rgba(30, 111, 75, 0.12)',
        '--bt-warning': '#925410',
        '--bt-warning-soft': 'rgba(180, 120, 32, 0.14)',
        '--bt-danger': '#B4232C',
        '--bt-danger-soft': 'rgba(180, 35, 44, 0.11)',
        '--bt-info': '#1E5E8A',
        '--bt-info-soft': 'rgba(30, 94, 138, 0.12)',
        '--bt-input-bg': '#FFFFFF',
        '--bt-header-bg': 'rgba(249, 246, 240, 0.96)',
        '--bt-scrim': 'rgba(34, 28, 24, 0.42)',
        '--bt-shadow': '0 14px 36px -14px rgba(56, 42, 30, 0.16)',
      } as CSSProperties,
    };
  }

  // Dark family themes: dark, rain, starlight, snow, dark custom
  const darkAccent =
    activeTheme === 'rain'
      ? '#60A5FA'
      : activeTheme === 'starlight'
        ? '#A78BFA'
        : activeTheme === 'snow'
          ? '#7DD3FC'
          : activeTheme === 'custom' && customThemeConfig?.primary
            ? customThemeConfig.primary
            : '#C9A86A';

  return {
    isDark: true,
    vars: {
      '--bt-bg': '#151822',
      '--bt-bg-elevated': '#1B202E',
      '--bt-surface': '#1E2332',
      '--bt-surface-soft': '#252B3D',
      '--bt-surface-muted': '#2E354A',
      '--bt-wood': '#4D382B',
      '--bt-wood-mid': '#614737',
      '--bt-wood-deep': '#32231B',
      '--bt-wood-ledge': '#584032',
      '--bt-bookcase-bg': '#221C1B',
      '--bt-bookcase-alcove': '#191C26',
      '--bt-ink': '#F1ECE3',
      '--bt-ink-strong': '#FAF6EE',
      '--bt-ink-muted': '#B4B9C7',
      '--bt-border': 'rgba(201, 168, 106, 0.22)',
      '--bt-border-strong': 'rgba(201, 168, 106, 0.42)',
      '--bt-accent': darkAccent,
      '--bt-accent-hover': darkAccent,
      '--bt-accent-soft': 'rgba(201, 168, 106, 0.16)',
      '--bt-accent-ink': '#141720',
      '--bt-sage': '#7AA585',
      '--bt-sage-soft': 'rgba(122, 165, 133, 0.16)',
      '--bt-gold': '#D2B378',
      '--bt-gold-soft': 'rgba(210, 179, 120, 0.16)',
      '--bt-parchment': '#EAE0CD',
      '--bt-parchment-ink': '#2A2016',
      '--bt-success': '#6EE7B7',
      '--bt-success-soft': 'rgba(16, 185, 129, 0.16)',
      '--bt-warning': '#FCD34D',
      '--bt-warning-soft': 'rgba(245, 158, 11, 0.16)',
      '--bt-danger': '#FDA4AF',
      '--bt-danger-soft': 'rgba(244, 63, 94, 0.16)',
      '--bt-info': '#93C5FD',
      '--bt-info-soft': 'rgba(59, 130, 246, 0.16)',
      '--bt-input-bg': '#141824',
      '--bt-header-bg': 'rgba(21, 24, 34, 0.96)',
      '--bt-scrim': 'rgba(8, 10, 16, 0.68)',
      '--bt-shadow': '0 18px 42px -16px rgba(4, 6, 12, 0.72)',
    } as CSSProperties,
  };
}
