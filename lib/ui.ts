import { useColorScheme } from 'react-native';
import { useStore } from './store';

export interface Palette {
  fond: string;
  carte: string;
  texte: string;
  texteSecond: string;
  bordure: string;
  primaire: string;
  primaireDoux: string;
  revenu: string;
  depense: string;
  epargne: string;
  danger: string;
  alerte: string;
  ok: string;
  barreTab: string;
  entree: string;
}

export const clair: Palette = {
  fond: '#F4F4F2',
  carte: '#FFFFFF',
  texte: '#1D2B24',
  texteSecond: '#67706B',
  bordure: '#E4E7E4',
  primaire: '#1F6F54',
  primaireDoux: '#E3F0EA',
  revenu: '#1F8A5B',
  depense: '#C0463B',
  epargne: '#2B6CB0',
  danger: '#C0392B',
  alerte: '#B97A1F',
  ok: '#1F8A5B',
  barreTab: '#FFFFFF',
  entree: '#F1F3F1',
};

export const sombre: Palette = {
  fond: '#121714',
  carte: '#1C231F',
  texte: '#EDF1EE',
  texteSecond: '#9AA69F',
  bordure: '#2A332E',
  primaire: '#4CAF87',
  primaireDoux: '#22352C',
  revenu: '#54C08A',
  depense: '#E07A6F',
  epargne: '#6FA8DC',
  danger: '#E07A6F',
  alerte: '#E0B15E',
  ok: '#54C08A',
  barreTab: '#1C231F',
  entree: '#242C27',
};

export function useTheme(): Palette {
  const { etat } = useStore();
  const system = useColorScheme();
  return etat?.reglages.theme === 'sombre' || (etat?.reglages.theme === 'systeme' && system === 'dark') ? sombre : clair;
}

export const PALETTES_CAT = [
  '#1F6F54', '#2B6CB0', '#C0463B', '#B97A1F', '#5B3E96',
  '#2E7D6B', '#8A4F2D', '#3E5C8A', '#7A2E4D', '#4F6B2E',
];
