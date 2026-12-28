export const parseISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const iso = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const aujourdhui = (): string => iso(new Date());

export const yyyyMm = (d: Date | string): string => {
  const dd = typeof d === 'string' ? parseISO(d) : d;
  return `${dd.getFullYear()}-${String(dd.getMonth() + 1).padStart(2, '0')}`;
};

export const addDays = (d: Date, n: number): Date => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

export const addMonths = (d: Date, n: number): Date => {
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const jour = Math.min(d.getDate(), daysInMonth(r.getFullYear(), r.getMonth() + 1));
  r.setDate(jour);
  return r;
};

export const daysInMonth = (annee: number, mois: number): number => new Date(annee, mois, 0).getDate();

export const startOfWeek = (d: Date): Date => {
  const r = new Date(d);
  const dec = (r.getDay() + 6) % 7;
  r.setDate(r.getDate() - dec);
  return r;
};

export const fmtDate = (s: string): string =>
  parseISO(s).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

export const fmtDateLongue = (s: string): string =>
  parseISO(s).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

export const fmtMois = (ym: string): string => {
  const [a, m] = ym.split('-').map(Number);
  return `${MOIS[m - 1]} ${a}`;
};

export const fmtMoisCourt = (ym: string): string => {
  const [, m] = ym.split('-').map(Number);
  return MOIS[m - 1].slice(0, 4).replace('.', '');
};

export const euro = (n: number, devise = 'EUR'): string => {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise }).format(n);
  } catch {
    return `${n.toFixed(2)} €`;
  }
};

export const num = (n: number): string => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);

export const parseMontant = (s: string): number => {
  const normalized = String(s).replace(/\s/g, '').replace(',', '.');
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) return 0;
  const v = Number(normalized);
  return Number.isFinite(v) && Math.abs(v) <= 1e10 ? arrondi(v) : 0;
};

export const addFrequence = (dateISO: string, freq: string): string => {
  const d = parseISO(dateISO);
  switch (freq) {
    case 'hebdomadaire': return iso(addDays(d, 7));
    case 'mensuel': return iso(addMonths(d, 1));
    case 'trimestriel': return iso(addMonths(d, 3));
    case 'annuel': return iso(addMonths(d, 12));
    default: return dateISO;
  }
};

export const joursEntre = (a: string, b: string): number =>
  Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86400000);

export const uid = (): string =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 9)}`;

export const dateValide = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parseISO(s)) === s;
export const centimes = (n: number): number => Math.round(n * 100);
export const arrondi = (n: number): number => centimes(n) / 100;
export const somme = (values: number[]): number => values.reduce((a, n) => a + centimes(n), 0) / 100;
