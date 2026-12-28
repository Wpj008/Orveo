export type UUID = string;

export interface Compte {
  id: UUID;
  nom: string;
  type: 'espèces' | 'courant' | 'épargne' | 'carte' | 'autre';
  couleur: string;
  icone: string;
  soldeInitial: number;
  ordre: number;
  archive?: boolean;
}

export interface Categorie {
  id: UUID;
  nom: string;
  icone: string;
  couleur: string;
  type: 'depense' | 'revenu';
  personnalisee: boolean;
}

export type Frequence = 'hebdomadaire' | 'mensuel' | 'trimestriel' | 'annuel';

export interface Transaction {
  id: UUID;
  type: 'depense' | 'revenu' | 'transfert';
  montant: number;
  date: string; // yyyy-mm-dd
  categorieId?: UUID | null;
  sousCategorie?: string | null;
  compteId: UUID;
  compteDestId?: UUID | null;
  moyenPaiement?: string | null;
  lieu?: string | null;
  note?: string | null;
  source?: string | null;
  recu?: boolean;
  recurrente?: boolean;
  frequence?: Frequence | null;
  justificatif?: string | null;
  abonnementId?: UUID | null;
  echeanceId?: string;
  createdAt: string;
}

export interface Budget {
  id: UUID;
  categorieId?: UUID | null; // null = budget global
  periode: 'hebdomadaire' | 'mensuel' | 'annuel';
  montant: number;
  reporterReste: boolean;
}

export interface Abonnement {
  id: UUID;
  nom: string;
  montant: number;
  categorieId?: UUID | null;
  compteId: UUID;
  frequence: Frequence;
  prochaineEcheance: string;
  jourAncre?: number;
  joursRappel: number;
  actif: boolean;
  finEssai?: string | null;
  dateRenouvellement?: string | null;
  note?: string | null;
}

export interface Objectif {
  id: UUID;
  nom: string;
  montantCible: number;
  dateLimite?: string | null;
  couleur?: string;
  note?: string | null;
}

export interface MouvementEpargne {
  prevu?: boolean;
  id: UUID;
  objectifId: UUID;
  type: 'versement' | 'retrait';
  montant: number;
  date: string;
  compteId?: UUID | null;
  recurrente?: boolean;
  frequence?: Frequence | null;
  note?: string | null;
}

export interface Dette {
  id: UUID;
  sens: 'prete' | 'emprunte';
  personne: string;
  montantTotal: number;
  date: string;
  echeance?: string | null;
  note?: string | null;
}

export interface Remboursement {
  id: UUID;
  detteId: UUID;
  montant: number;
  date: string;
  note?: string | null;
}

export interface RapportGenere {
  id: UUID;
  titre: string;
  periodeLabel: string;
  dateGenere: string;
}

export interface Reglages {
  devise: string;
  debutMois: number;
  theme: 'clair' | 'sombre' | 'systeme';
  profil?: string;
  notifications?: { budget: boolean; abonnement: boolean; revenu: boolean; objectif: boolean };
  pinCode: string | null;
  biometrie: boolean;
  demoChargee: boolean;
  rappelQuotidien: boolean;
  rapports: RapportGenere[];
}

export interface Etat {
  version: number;
  occurrencesIgnorees?: string[];
  comptes: Compte[];
  categories: Categorie[];
  transactions: Transaction[];
  budgets: Budget[];
  abonnements: Abonnement[];
  objectifs: Objectif[];
  mouvements: MouvementEpargne[];
  dettes: Dette[];
  remboursements: Remboursement[];
  reglages: Reglages;
}

export const SOURCES_REVENU = [
  'Salaire',
  'Alternance',
  'Stage',
  'Bourse',
  'Aide familiale',
  'Freelance',
  'Remboursement',
  'Vente',
  'Autre revenu',
];

export const MOYENS_PAIEMENT = ['Carte', 'Espèces', 'Virement', 'Prélèvement', 'Autre'];
