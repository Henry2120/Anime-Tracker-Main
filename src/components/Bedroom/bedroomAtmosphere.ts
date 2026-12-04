import type { AppTheme, CustomThemeConfig, RainIntensityLevel } from '../../types/theme';

export type WindowWeatherKind = 'none' | 'rain' | 'petals' | 'snow' | 'leaves' | 'stars';

export interface BedroomAtmosphereProfile {
  isNight: boolean;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  celestialColor: string;
  celestialGlow: string;
  celestialMode: 'sun' | 'moon' | 'none';
  wallColor: string;
  wallTrimColor: string;
  ceilingTint: string;
  accentHex: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  windowLightColor: string;
  windowLightIntensity: number;
  interiorFillColor: string;
  interiorFillIntensity: number;
  lampGlowIntensity: number;
  fogColor: string;
  glassTint: string;
  glassOpacity: number;
  weatherKind: WindowWeatherKind;
  weatherIntensity: number;
  weatherLabel: string;
}

export function resolveBedroomAtmosphere(
  theme: AppTheme,
  rainIntensity: RainIntensityLevel,
  customTheme?: CustomThemeConfig,
  isLiveWeather?: boolean
): BedroomAtmosphereProfile {
  const weatherSourceNote = isLiveWeather ? ' · Live Weather' : '';

  switch (theme) {
    case 'dark':
      return {
        isNight: true,
        skyTop: '#0B1022',
        skyMid: '#18223C',
        skyBottom: '#293558',
        celestialColor: '#E5ECFF',
        celestialGlow: '#8FA8E8',
        celestialMode: 'moon',
        wallColor: '#2B2934',
        wallTrimColor: '#3E3B4A',
        ceilingTint: '#1E1D25',
        accentHex: '#9A8CEE',
        hemiSky: '#8FA0D4',
        hemiGround: '#241F29',
        hemiIntensity: 0.72,
        windowLightColor: '#9FB6EE',
        windowLightIntensity: 1.05,
        interiorFillColor: '#FFC98B',
        interiorFillIntensity: 1.15,
        lampGlowIntensity: 1.3,
        fogColor: '#17161F',
        glassTint: '#8FAEE8',
        glassOpacity: 0.16,
        weatherKind: rainIntensity > 0 ? 'rain' : 'stars',
        weatherIntensity: Math.max(rainIntensity, 1),
        weatherLabel: `Sumi Night${weatherSourceNote}`,
      };

    case 'rain': {
      const effectiveRain = rainIntensity > 0 ? rainIntensity : 2;
      return {
        isNight: true,
        skyTop: '#091426',
        skyMid: '#142742',
        skyBottom: '#243F63',
        celestialColor: '#9CC7F0',
        celestialGlow: '#38BDF8',
        celestialMode: 'none',
        wallColor: '#233044',
        wallTrimColor: '#334663',
        ceilingTint: '#192435',
        accentHex: '#38BDF8',
        hemiSky: '#7BB3DE',
        hemiGround: '#1B2533',
        hemiIntensity: 0.76,
        windowLightColor: '#8FC8F2',
        windowLightIntensity: 1.1,
        interiorFillColor: '#FFD09A',
        interiorFillIntensity: 1.2,
        lampGlowIntensity: 1.4,
        fogColor: '#101D30',
        glassTint: '#7BC4EC',
        glassOpacity: 0.22,
        weatherKind: 'rain',
        weatherIntensity: effectiveRain,
        weatherLabel: `Rainy Night${weatherSourceNote}`,
      };
    }

    case 'starlight':
      return {
        isNight: true,
        skyTop: '#07091C',
        skyMid: '#13163B',
        skyBottom: '#2A2760',
        celestialColor: '#F3EEFF',
        celestialGlow: '#A78BFA',
        celestialMode: 'moon',
        wallColor: '#252642',
        wallTrimColor: '#37385C',
        ceilingTint: '#191A31',
        accentHex: '#A78BFA',
        hemiSky: '#9B8DF5',
        hemiGround: '#1D1A33',
        hemiIntensity: 0.72,
        windowLightColor: '#B5A8FF',
        windowLightIntensity: 1.08,
        interiorFillColor: '#FFD6A5',
        interiorFillIntensity: 1.15,
        lampGlowIntensity: 1.35,
        fogColor: '#0E1028',
        glassTint: '#9C96EB',
        glassOpacity: 0.16,
        weatherKind: rainIntensity > 0 ? 'rain' : 'stars',
        weatherIntensity: rainIntensity > 0 ? rainIntensity : 2,
        weatherLabel: `Starlight Sky${weatherSourceNote}`,
      };

    case 'snow':
      return {
        isNight: true,
        skyTop: '#0C172B',
        skyMid: '#1C3152',
        skyBottom: '#39557A',
        celestialColor: '#E8F4FF',
        celestialGlow: '#7DD3FC',
        celestialMode: 'moon',
        wallColor: '#2A3548',
        wallTrimColor: '#3E4D66',
        ceilingTint: '#1E2738',
        accentHex: '#7DD3FC',
        hemiSky: '#B8DCF7',
        hemiGround: '#242D3C',
        hemiIntensity: 0.88,
        windowLightColor: '#CDE8FF',
        windowLightIntensity: 1.25,
        interiorFillColor: '#FFD8AC',
        interiorFillIntensity: 1.05,
        lampGlowIntensity: 1.2,
        fogColor: '#142033',
        glassTint: '#BBE2FF',
        glassOpacity: 0.18,
        weatherKind: 'snow',
        weatherIntensity: Math.max(rainIntensity, 2),
        weatherLabel: `Winter Snowfall${weatherSourceNote}`,
      };

    case 'sakura':
      return {
        isNight: false,
        skyTop: '#A4C8EB',
        skyMid: '#DFCFE4',
        skyBottom: '#FCE4EC',
        celestialColor: '#FFF4DC',
        celestialGlow: '#FFD4E2',
        celestialMode: 'sun',
        wallColor: '#FBF3F5',
        wallTrimColor: '#EADAE0',
        ceilingTint: '#FDF7F8',
        accentHex: '#E06D8A',
        hemiSky: '#FFF2F6',
        hemiGround: '#D6BEBE',
        hemiIntensity: 1.05,
        windowLightColor: '#FFE8F0',
        windowLightIntensity: 1.55,
        interiorFillColor: '#FFF3E4',
        interiorFillIntensity: 0.42,
        lampGlowIntensity: 0.35,
        fogColor: '#F5E7EC',
        glassTint: '#FFEFF4',
        glassOpacity: 0.12,
        weatherKind: rainIntensity > 0 ? 'rain' : 'petals',
        weatherIntensity: rainIntensity > 0 ? rainIntensity : 2,
        weatherLabel: `Sakura Breeze${weatherSourceNote}`,
      };

    case 'sunny':
      return {
        isNight: false,
        skyTop: '#569CE6',
        skyMid: '#8EC5F8',
        skyBottom: '#DCEFFF',
        celestialColor: '#FFF7D6',
        celestialGlow: '#FDE68A',
        celestialMode: 'sun',
        wallColor: '#F7F8FA',
        wallTrimColor: '#E1E6EE',
        ceilingTint: '#FAFBFD',
        accentHex: '#0284C7',
        hemiSky: '#EFF7FF',
        hemiGround: '#D6CEC4',
        hemiIntensity: 1.12,
        windowLightColor: '#FFF6DE',
        windowLightIntensity: 1.85,
        interiorFillColor: '#FFF5E6',
        interiorFillIntensity: 0.35,
        lampGlowIntensity: 0.2,
        fogColor: '#EBF3FB',
        glassTint: '#E0F2FE',
        glassOpacity: 0.1,
        weatherKind: rainIntensity > 0 ? 'rain' : 'none',
        weatherIntensity: rainIntensity,
        weatherLabel: `Clear Daylight${weatherSourceNote}`,
      };

    case 'cloudy':
      return {
        isNight: false,
        skyTop: '#8C9BB0',
        skyMid: '#B2BFCF',
        skyBottom: '#D6DFEA',
        celestialColor: '#E8EDF3',
        celestialGlow: '#CBD5E1',
        celestialMode: 'none',
        wallColor: '#EEF1F4',
        wallTrimColor: '#D6DCE3',
        ceilingTint: '#F4F6F8',
        accentHex: '#64748B',
        hemiSky: '#DDE5EE',
        hemiGround: '#C5C0BA',
        hemiIntensity: 1.0,
        windowLightColor: '#E2E9F2',
        windowLightIntensity: 1.35,
        interiorFillColor: '#FFE8C8',
        interiorFillIntensity: 0.55,
        lampGlowIntensity: 0.55,
        fogColor: '#E4E8EE',
        glassTint: '#CBD5E1',
        glassOpacity: 0.14,
        weatherKind: rainIntensity > 0 ? 'rain' : 'none',
        weatherIntensity: rainIntensity,
        weatherLabel: `Calm Overcast${weatherSourceNote}`,
      };

    case 'autumn':
      return {
        isNight: false,
        skyTop: '#7B678C',
        skyMid: '#D88D68',
        skyBottom: '#FAD29A',
        celestialColor: '#FFE4A8',
        celestialGlow: '#F59E0B',
        celestialMode: 'sun',
        wallColor: '#F9F2E8',
        wallTrimColor: '#E7D8C3',
        ceilingTint: '#FCF7F0',
        accentHex: '#D97706',
        hemiSky: '#FFE8CB',
        hemiGround: '#C9AE94',
        hemiIntensity: 1.02,
        windowLightColor: '#FFD699',
        windowLightIntensity: 1.65,
        interiorFillColor: '#FFD59E',
        interiorFillIntensity: 0.55,
        lampGlowIntensity: 0.6,
        fogColor: '#F4E8D6',
        glassTint: '#FDE6BD',
        glassOpacity: 0.12,
        weatherKind: rainIntensity > 0 ? 'rain' : 'leaves',
        weatherIntensity: rainIntensity > 0 ? rainIntensity : 2,
        weatherLabel: `Maple Sunset${weatherSourceNote}`,
      };

    case 'custom': {
      const hex = customTheme?.pageBg || '#F7F5F2';
      const clean = hex.replace('#', '');
      const r = parseInt(clean.slice(0, 2), 16) || 240;
      const g = parseInt(clean.slice(2, 4), 16) || 238;
      const b = parseInt(clean.slice(4, 6), 16) || 235;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const isNight = lum < 0.45;
      const accent = customTheme?.primary || '#7567C7';
      return {
        isNight,
        skyTop: isNight ? '#0E1226' : '#8DB8E6',
        skyMid: isNight ? '#212747' : '#C7DCF2',
        skyBottom: isNight ? '#383C66' : '#EFECE8',
        celestialColor: isNight ? '#EAEFFF' : '#FFF6DA',
        celestialGlow: accent,
        celestialMode: isNight ? 'moon' : 'sun',
        wallColor: isNight ? '#282634' : '#F4F1EC',
        wallTrimColor: isNight ? '#3D394C' : '#DFDAD2',
        ceilingTint: isNight ? '#1D1B26' : '#F9F7F4',
        accentHex: accent,
        hemiSky: isNight ? '#9DA9DB' : '#F6F3EC',
        hemiGround: isNight ? '#24202B' : '#C9BFB4',
        hemiIntensity: isNight ? 0.76 : 1.06,
        windowLightColor: isNight ? '#A9BAEC' : '#FFF1D9',
        windowLightIntensity: isNight ? 1.1 : 1.55,
        interiorFillColor: '#FFD6A3',
        interiorFillIntensity: isNight ? 1.15 : 0.48,
        lampGlowIntensity: isNight ? 1.25 : 0.4,
        fogColor: isNight ? '#15141E' : '#EFECE7',
        glassTint: isNight ? '#9FB2E8' : '#E5EDF5',
        glassOpacity: isNight ? 0.16 : 0.12,
        weatherKind: rainIntensity > 0 ? 'rain' : isNight ? 'stars' : 'none',
        weatherIntensity: rainIntensity > 0 ? rainIntensity : 1,
        weatherLabel: `Custom Atmosphere${weatherSourceNote}`,
      };
    }

    case 'light':
    default:
      return {
        isNight: false,
        skyTop: '#76AFE6',
        skyMid: '#AFD3F4',
        skyBottom: '#E9F2FA',
        celestialColor: '#FFF7DF',
        celestialGlow: '#FDE68A',
        celestialMode: 'sun',
        wallColor: '#F5F2EC',
        wallTrimColor: '#E3DDD4',
        ceilingTint: '#FAF8F5',
        accentHex: '#7567C7',
        hemiSky: '#F5F7FB',
        hemiGround: '#CFC5B8',
        hemiIntensity: 1.08,
        windowLightColor: '#FFF4DC',
        windowLightIntensity: 1.65,
        interiorFillColor: '#FFE5C4',
        interiorFillIntensity: 0.42,
        lampGlowIntensity: 0.35,
        fogColor: '#EEEBE5',
        glassTint: '#E6F1FA',
        glassOpacity: 0.11,
        weatherKind: rainIntensity > 0 ? 'rain' : 'none',
        weatherIntensity: rainIntensity,
        weatherLabel: `Soft Daylight${weatherSourceNote}`,
      };
  }
}
