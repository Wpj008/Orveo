export const CATS_DEP: Array<[string, string, string]> = [
  ['Alimentation', 'shopping-cart', '#1F6F54'],
  ['Courses', 'basket', '#2E7D6B'],
  ['Restaurants', 'utensils', '#C0463B'],
  ['Transport', 'car', '#3E5C8A'],
  ['Logement', 'home', '#8A4F2D'],
  ['Factures', 'receipt', '#B97A1F'],
  ['Santé', 'heart-pulse', '#2B6CB0'],
  ['Études', 'graduation-cap', '#5B3E96'],
  ['Téléphone', 'smartphone', '#4F6B2E'],
  ['Loisirs', 'gamepad-2', '#7A2E4D'],
  ['Shopping', 'shirt', '#946B2D'],
  ['Sport', 'dumbbell', '#245E4B'],
  ['Cadeaux', 'gift', '#B0486B'],
  ['Famille', 'users', '#4A5E3A'],
  ['Autres', 'circle-ellipsis', '#67706B'],
];

export const CATS_REV: Array<[string, string, string]> = [
  ['Salaire', 'briefcase', '#1F8A5B'],
  ['Aides', 'landmark', '#2B6CB0'],
  ['Freelance', 'laptop', '#7A5E2D'],
  ['Ventes', 'tag', '#8A4F2D'],
  ['Autres revenus', 'circle-ellipsis', '#67706B'],
];

const DEMO_COMPTE = (id: string, nom: string, type: any, couleur: string, icone: string, soldeInitial: number, ordre: number) => ({
  id, nom, type, couleur, icone, soldeInitial, ordre,
});
const DEMO_CAT = (i: number, nom: string, icone: string, couleur: string, type: 'depense' | 'revenu') => ({
  id: `cat-${i}`, nom, icone, couleur, type, personnalisee: false,
});

function isoD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function moisDemo(): number[] {
  const now = new Date();
  const r: number[] = [];
  for (let k = 5; k >= 0; k--) r.push(now.getMonth() - k);
  return r;
}

export function construireDemo(): any {
  const comptes = [
    DEMO_COMPTE('cpt-courant', 'Compte courant', 'courant', '#1F6F54', 'landmark', 1200, 0),
    DEMO_COMPTE('cpt-especes', 'Espèces', 'espèces', '#B97A1F', 'banknote', 80, 1),
    DEMO_COMPTE('cpt-epargne', 'Livret A', 'épargne', '#2B6CB0', 'piggy-bank', 3200, 2),
  ];
  const categories = [
    ...CATS_DEP.map(([nom, icone, couleur], i) => DEMO_CAT(i + 1, nom, icone, couleur, 'depense')),
    ...CATS_REV.map(([nom, icone, couleur], i) => DEMO_CAT(100 + i, nom, icone, couleur, 'revenu')),
  ];
  const cat = (nom: string) => categories.find((c: any) => c.nom === nom)?.id;
  const transactions: any[] = [];
  let n = 0;
  const tx = (t: any) => transactions.push({ id: `tx-${n++}`, createdAt: isoD(new Date()), ...t });

  const annee = new Date().getFullYear();
  const auj = new Date();
  moisDemo().forEach((mois, idx) => {
    const y = annee + Math.floor(mois / 12);
    const m = ((mois % 12) + 12) % 12 + 1;
    const D = (j: number) => isoD(new Date(y, m - 1, Math.min(j, 28)));
    // Revenus
    tx({ type: 'revenu', montant: 1050, date: D(2), source: 'Alternance', categorieId: cat('Salaire'), compteId: 'cpt-courant', recu: true, note: 'Salaire alternance' });
    if (idx % 2 === 1) tx({ type: 'revenu', montant: 120, date: D(15), source: 'Aide familiale', categorieId: cat('Aides'), compteId: 'cpt-courant', recu: true });
    // Loyer via abonnement payé
    tx({ type: 'depense', montant: 480, date: D(3), categorieId: cat('Logement'), compteId: 'cpt-courant', moyenPaiement: 'Prélèvement', abonnementId: 'abo-loyer', note: 'Loyer colocation' });
    tx({ type: 'depense', montant: 19.99, date: D(5), categorieId: cat('Téléphone'), compteId: 'cpt-courant', moyenPaiement: 'Prélèvement', abonnementId: 'abo-mobile', note: 'Forfait mobile' });
    // Courses alimentaires
    for (const j of [4, 11, 18, 25]) {
      tx({ type: 'depense', montant: 28 + ((j * 13) % 30), date: D(j), categorieId: cat('Alimentation'), compteId: idx % 2 ? 'cpt-especes' : 'cpt-courant', moyenPaiement: idx % 2 ? 'Espèces' : 'Carte', lieu: 'Super U' });
    }
    tx({ type: 'depense', montant: 12.5, date: D(8), categorieId: cat('Restaurants'), compteId: 'cpt-courant', moyenPaiement: 'Carte', lieu: 'Le Petit Bistrot' });
    tx({ type: 'depense', montant: 32, date: D(12), categorieId: cat('Transport'), compteId: 'cpt-courant', moyenPaiement: 'Carte', note: 'Abonnement de transport' });
    tx({ type: 'depense', montant: 24.9, date: D(16), categorieId: cat('Loisirs'), compteId: 'cpt-courant', moyenPaiement: 'Carte', note: 'Cinéma' });
    if (idx === 5) {
      tx({ type: 'depense', montant: 45, date: isoD(auj), categorieId: cat('Shopping'), compteId: 'cpt-courant', moyenPaiement: 'Carte' });
      tx({ type: 'depense', montant: 18.4, date: isoD(auj), categorieId: cat('Alimentation'), compteId: 'cpt-especes', moyenPaiement: 'Espèces', lieu: 'Marché' });
    }
    // Épargne : versement mensuel vers l'objectif fonds d'urgence
    tx({ type: 'transfert', montant: 100, date: D(6), compteId: 'cpt-courant', compteDestId: 'cpt-epargne', note: 'Versement épargne' });
  });

  const budgets = [
    { id: 'bud-global', categorieId: null, periode: 'mensuel', montant: 900, reporterReste: false },
    { id: 'bud-ali', categorieId: cat('Alimentation'), periode: 'mensuel', montant: 220, reporterReste: true },
    { id: 'bud-resto', categorieId: cat('Restaurants'), periode: 'mensuel', montant: 60, reporterReste: false },
    { id: 'bud-trans', categorieId: cat('Transport'), periode: 'mensuel', montant: 40, reporterReste: false },
  ];

  const echeanceProche = isoD(new Date(Date.now() + 3 * 86400000));
  const echeanceLoin = isoD(new Date(Date.now() + 18 * 86400000));
  const abonnements = [
    { id: 'abo-loyer', nom: 'Loyer', montant: 480, categorieId: cat('Logement'), compteId: 'cpt-courant', frequence: 'mensuel', prochaineEcheance: isoD(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 3)), joursRappel: 2, actif: true, finEssai: null, dateRenouvellement: null, note: null },
    { id: 'abo-mobile', nom: 'Forfait mobile', montant: 19.99, categorieId: cat('Téléphone'), compteId: 'cpt-courant', frequence: 'mensuel', prochaineEcheance: isoD(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 5)), joursRappel: 3, actif: true, finEssai: null, dateRenouvellement: null, note: null },
    { id: 'abo-stream', nom: 'Streaming vidéo', montant: 13.49, categorieId: cat('Loisirs'), compteId: 'cpt-courant', frequence: 'mensuel', prochaineEcheance: echeanceProche, joursRappel: 3, actif: true, finEssai: echeanceProche, dateRenouvellement: echeanceProche, note: 'Essai gratuit en cours' },
    { id: 'abo-sport', nom: 'Salle de sport', montant: 24.9, categorieId: cat('Sport'), compteId: 'cpt-courant', frequence: 'mensuel', prochaineEcheance: echeanceLoin, joursRappel: 2, actif: true, finEssai: null, dateRenouvellement: null, note: null },
  ];

  const objectifs = [
    { id: 'obj-urgence', nom: "Fonds d'urgence", montantCible: 3000, dateLimite: isoD(new Date(annee + 1, 5, 30)), couleur: '#1F6F54', note: '3 mois de dépenses' },
    { id: 'obj-voyage', nom: 'Voyage en Italie', montantCible: 1200, dateLimite: isoD(new Date(annee, new Date().getMonth() + 6, 1)), couleur: '#2B6CB0', note: null },
    { id: 'obj-ordi', nom: 'Nouveau portable', montantCible: 900, dateLimite: null, couleur: '#B97A1F', note: null },
  ];

  const mouvements = [
    { id: 'mv-1', objectifId: 'obj-urgence', type: 'versement', montant: 300, date: isoD(new Date(annee, 0, 10)), compteId: 'cpt-epargne', recurrente: false, frequence: null, note: null },
    { id: 'mv-2', objectifId: 'obj-urgence', type: 'versement', montant: 100, date: isoD(new Date(annee, 1, 6)), compteId: 'cpt-epargne', recurrente: true, frequence: 'mensuel', note: null },
    { id: 'mv-3', objectifId: 'obj-voyage', type: 'versement', montant: 150, date: isoD(new Date(annee, 2, 12)), compteId: 'cpt-epargne', recurrente: false, frequence: null, note: 'Virement initial' },
    { id: 'mv-4', objectifId: 'obj-urgence', type: 'versement', montant: 100, date: isoD(new Date(annee, new Date().getMonth() - 2 < 0 ? 0 : new Date().getMonth() - 2, 6)), compteId: 'cpt-epargne', recurrente: true, frequence: 'mensuel', note: null },
    { id: 'mv-5', objectifId: 'obj-voyage', type: 'versement', montant: 60, date: isoD(new Date(annee, new Date().getMonth() - 1 < 0 ? 0 : new Date().getMonth() - 1, 8)), compteId: 'cpt-epargne', recurrente: false, frequence: null, note: null },
  ];

  const dettes = [
    { id: 'dette-1', sens: 'prete', personne: 'Alex M.', montantTotal: 150, date: isoD(new Date(annee, new Date().getMonth() - 1 < 0 ? 0 : new Date().getMonth() - 1, 20)), echeance: isoD(new Date(annee, new Date().getMonth() + 1 < 12 ? new Date().getMonth() + 1 : 0, 20)), note: 'Week-end à la mer' },
    { id: 'dette-2', sens: 'emprunte', personne: 'Papa', montantTotal: 400, date: isoD(new Date(annee, 0, 5)), echeance: isoD(new Date(annee, 7, 31)), note: 'Achat du vélo' },
  ];
  const remboursements = [
    { id: 'rem-1', detteId: 'dette-2', montant: 100, date: isoD(new Date(annee, 2, 15)), note: null },
    { id: 'rem-2', detteId: 'dette-2', montant: 100, date: isoD(new Date(annee, 4, 15)), note: null },
  ];

  return { comptes, categories, transactions, budgets, abonnements, objectifs, mouvements, dettes, remboursements };
}
