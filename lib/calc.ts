import type { Etat, Transaction, Budget, Abonnement } from './types';
import { parseISO, iso, addDays, addMonths, daysInMonth, startOfWeek, aujourdhui, somme, arrondi, centimes } from './format';

/* ---------- Fenêtres de temps ---------- */

export interface Fenetre { debut: string; fin: string; }

// Fenêtre du mois budgétaire contenant dateRef (jour de début réglable)
export function fenetreMois(dateRef: string, debutMois: number): Fenetre {
  const d = parseISO(dateRef);
  let annee = d.getFullYear();
  let mois = d.getMonth(); // 0-11
  let deb = new Date(annee, mois, debutMois);
  if (d.getTime() < deb.getTime()) { deb = addMonths(deb, -1); }
  const fin = addDays(addMonths(deb, 1), -1);
  return { debut: iso(deb), fin: iso(fin) };
}

export function fenetreMoisPrecedent(dateRef: string, debutMois: number): Fenetre {
  const f = fenetreMois(dateRef, debutMois);
  return fenetreMois(iso(addDays(parseISO(f.debut), -1)), debutMois);
}

export function fenetreSemaine(dateRef: string): Fenetre {
  const d = startOfWeek(parseISO(dateRef));
  return { debut: iso(d), fin: iso(addDays(d, 6)) };
}

export function fenetreAnnee(dateRef: string, debutMois: number): Fenetre {
  const d = parseISO(dateRef);
  const an = d.getFullYear() - (d.getMonth() === 0 && d.getDate() < debutMois ? 1 : 0);
  const debut = new Date(an, 0, debutMois);
  return { debut: iso(debut), fin: iso(addDays(addMonths(debut, 12), -1)) };
}

export function dansFenetre(date: string, f: Fenetre): boolean {
  return date >= f.debut && date <= f.fin;
}

/* ---------- Transactions filtrées ---------- */

export const depenses = (e: Etat): Transaction[] => e.transactions.filter((t) => t.type === 'depense' && estRecu(t));
export const revenus = (e: Etat): Transaction[] => e.transactions.filter((t) => t.type === 'revenu');
export const transfers = (e: Etat): Transaction[] => e.transactions.filter((t) => t.type === 'transfert');

export const estRecu = (t: Transaction): boolean => t.recu !== false && t.date <= aujourdhui();

/* ---------- Soldes ---------- */

export function soldeCompte(e: Etat, compteId: string): number {
  const c = e.comptes.find((x) => x.id === compteId);
  let s = c ? c.soldeInitial : 0;
  for (const t of e.transactions) {
    if (t.date > aujourdhui()) continue;
    if (t.type === 'revenu' && t.compteId === compteId && estRecu(t)) s += t.montant;
    else if (t.type === 'depense' && estRecu(t) && t.compteId === compteId) s -= t.montant;
    else if (t.type === 'transfert') {
      if (t.compteId === compteId) s -= t.montant;
      if (t.compteDestId === compteId) s += t.montant;
    }
  }
  // Objectifs = affectation d'argent existant, pas un deuxième mouvement bancaire.
  return arrondi(s);
}

export function soldesTotaux(e: Etat) {
  const parCompte: Record<string, number> = {};
  let total = 0;
  for (const c of e.comptes) {
    const s = soldeCompte(e, c.id);
    parCompte[c.id] = s;
    total += s;
  }
  return { parCompte, total: arrondi(total) };
}

/* ---------- Épargne ---------- */

export function epargneObjectif(e: Etat, objectifId: string): number {
  let s = 0;
  for (const m of e.mouvements) {
    if (m.objectifId !== objectifId || m.prevu || m.date>aujourdhui()) continue;
    s += m.type === 'versement' ? m.montant : -m.montant;
  }
  return arrondi(s);
}

export function epargneTotale(e: Etat): number {
  let s = 0;
  for (const m of e.mouvements) if(!m.prevu&&m.date<=aujourdhui()) s += m.type === 'versement' ? m.montant : -m.montant;
  return arrondi(s);
}

/* ---------- Budgets ---------- */

export interface BudgetCalc {
  budget: Budget;
  fenetre: Fenetre;
  depense: number;
  plafond: number;
  report: number;
  reste: number;
  pct: number;
  resteParJour: number | null;
  jourFin: number;
}

function fenetreBudget(b: Budget, dateRef: string, debutMois: number): Fenetre {
  if (b.periode === 'hebdomadaire') return fenetreSemaine(dateRef);
  if (b.periode === 'annuel') return fenetreAnnee(dateRef, debutMois);
  return fenetreMois(dateRef, debutMois);
}

export function calcBudgets(e: Etat, dateRef: string): BudgetCalc[] {
  const res: BudgetCalc[] = [];
  for (const b of e.budgets) {
    const f = fenetreBudget(b, dateRef, e.reglages.debutMois);
    let dep = 0;
    for (const t of depenses(e)) {
      if (!dansFenetre(t.date, f)) continue;
      if (b.categorieId && t.categorieId !== b.categorieId) continue;
      dep += t.montant;
    }
    dep = arrondi(dep);
    const previous=fenetreBudget(b,iso(addDays(parseISO(f.debut),-1)),e.reglages.debutMois);
    const report=b.reporterReste&&b.periode==='mensuel' ? Math.max(0,arrondi(b.montant-depensesMois(e,previous,b.categorieId))) : 0;
    const plafond=arrondi(b.montant+report);
    const reste = arrondi(plafond - dep);
    const pct = plafond > 0 ? dep / plafond * 100 : 0;
    let resteParJour: number | null = null;
    if (b.periode === 'mensuel' && reste > 0) {
      const jours = Math.max(1, joursRestants(dateRef, f.fin) + 1);
      resteParJour = reste / jours;
    }
    res.push({ budget: b, fenetre: f, depense: dep, plafond, report, reste, pct, resteParJour, jourFin: parseISO(f.fin).getDate() });
  }
  return res;
}

export function depensesMois(e: Etat, f: Fenetre, categorieId?: string | null): number {
  let s = 0;
  for (const t of depenses(e)) {
    if (!dansFenetre(t.date, f)) continue;
    if (categorieId && t.categorieId !== categorieId) continue;
    s += t.montant;
  }
  return arrondi(s);
}

export function revenusMois(e: Etat, f: Fenetre): number {
  let s = 0;
  for (const t of revenus(e)) {
    if (dansFenetre(t.date, f) && estRecu(t)) s += t.montant;
  }
  return arrondi(s);
}

/* ---------- Abonnements ---------- */

export const mensualite = (montant: number, freq: string): number => {
  switch (freq) {
    case 'hebdomadaire': return (montant * 52) / 12;
    case 'trimestriel': return montant / 3;
    case 'annuel': return montant / 12;
    default: return montant;
  }
};

export function abonnementsActifs(e: Etat): Abonnement[] {
  return e.abonnements.filter((a) => a.actif);
}

export function totalAbonnements(e: Etat) {
  let mensuel = 0;
  for (const a of abonnementsActifs(e)) mensuel += mensualite(a.montant, a.frequence);
  return { mensuel, annuel: mensuel * 12 };
}

export function prochainsAbonnements(e: Etat, jours: number): Array<{ abo: Abonnement; date: string }> {
  const auj = aujourdhui();
  const lim = iso(addDays(parseISO(auj), jours));
  const res: Array<{ abo: Abonnement; date: string }> = [];
  for (const a of abonnementsActifs(e)) {
    let d = a.prochaineEcheance;
    let garde = 0;
    while (d <= lim && garde++ < 520) {
      if (!e.transactions.some(t => t.abonnementId === a.id && (t.echeanceId === d || (!t.echeanceId && t.date === d)))) res.push({ abo: a, date: d });
      const next = avancerEcheance(d, a.frequence, a.jourAncre??parseISO(a.prochaineEcheance).getDate());
      if (next <= d) break;
      d = next;
    }
  }
  return res.sort((x, y) => x.date.localeCompare(y.date));
}

export function avancerEcheance(dateISO: string, freq: string, ancre?:number): string {
  const d = parseISO(dateISO);
  if(freq==='hebdomadaire')return iso(addDays(d,7));
  const next=addMonths(d,freq==='annuel'?12:freq==='trimestriel'?3:1);
  if(ancre)next.setDate(Math.min(ancre,daysInMonth(next.getFullYear(),next.getMonth()+1)));
  return iso(next);
}

/* ---------- Revenus prévus ---------- */

export function revenusPrevus(e: Etat): Transaction[] {
  const auj = aujourdhui();
  return revenus(e)
    .filter((t) => !estRecu(t))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/* ---------- Alertes ---------- */

export interface Alerte {
  id: string;
  type: 'budget' | 'abonnement' | 'revenu' | 'objectif';
  titre: string;
  detail: string;
}

export function alertes(e: Etat): Alerte[] {
  const res: Alerte[] = [];
  const auj = aujourdhui();
  for (const b of calcBudgets(e, auj)) {
    if (b.pct >= 100) {
      const nom = b.budget.categorieId ? e.categories.find((c) => c.id === b.budget.categorieId)?.nom ?? 'Budget' : 'Budget global';
      res.push({ id: `al-bud-${b.budget.id}`, type: 'budget', titre: `${nom} dépassé`, detail: `${Math.round(b.pct)} % du budget utilisé` });
    } else if (b.pct >= 80) {
      const nom = b.budget.categorieId ? e.categories.find((c) => c.id === b.budget.categorieId)?.nom ?? 'Budget' : 'Budget global';
      res.push({ id: `al-bud-${b.budget.id}`, type: 'budget', titre: `${nom} presque dépassé`, detail: `${Math.round(b.pct)} % du budget utilisé` });
    }
  }
  for (const { abo, date } of prochainsAbonnements(e, 7)) {
    if (joursRestants(auj, date) <= abo.joursRappel) {
      res.push({ id: `al-abo-${abo.id}`, type: 'abonnement', titre: `${abo.nom} à payer`, detail: `Échéance le ${date} · ${abo.montant.toFixed(2)} €` });
    }
  }
  for (const r of revenusPrevus(e)) {
    if (r.date <= iso(addDays(parseISO(auj), 3))) {
      res.push({ id: `al-rev-${r.id}`, type: 'revenu', titre: 'Revenu attendu', detail: `${r.source ?? 'Revenu'} prévu le ${r.date}` });
    }
  }
  for (const o of e.objectifs) {
    if (o.dateLimite && o.dateLimite < auj && epargneObjectif(e, o.id) < o.montantCible) {
      res.push({ id: `al-obj-${o.id}`, type: 'objectif', titre: `Objectif en retard : ${o.nom}`, detail: `Date limite dépassée depuis le ${o.dateLimite}` });
    }
  }
  for(const m of e.mouvements.filter(m=>m.prevu&&m.date<=iso(addDays(parseISO(auj),3)))) {
    const obj=e.objectifs.find(o=>o.id===m.objectifId);
    res.push({id:'m:'+m.id,type:'objectif',titre:'Versement d’épargne prévu',detail:(obj?.nom??'Objectif')+' · '+m.date});
  }
  return res.filter(a=>e.reglages.notifications?.[a.type]!==false);
}

export const joursRestants = (de: string, a: string): number =>
  Math.round((parseISO(a).getTime() - parseISO(de).getTime()) / 86400000);

/* ---------- Statistiques ---------- */

export function parCategorie(e: Etat, f: Fenetre): Array<{ nom: string; couleur: string; montant: number }> {
  const map = new Map<string, number>();
  for (const t of depenses(e)) {
    if (!dansFenetre(t.date, f)) continue;
    const key = t.categorieId ?? 'sans';
    map.set(key, (map.get(key) ?? 0) + t.montant);
  }
  return [...map.entries()]
    .map(([id, montant]) => {
      const c = e.categories.find((x) => x.id === id);
      return { nom: c?.nom ?? 'Sans catégorie', couleur: c?.couleur ?? '#67706B', montant };
    })
    .sort((a, b) => b.montant - a.montant);
}

export function parSource(e: Etat, f: Fenetre): Array<{ nom: string; montant: number }> {
  const map = new Map<string, number>();
  for (const t of revenus(e)) {
    if (!dansFenetre(t.date, f) || !estRecu(t)) continue;
    const key = t.source ?? 'Autre';
    map.set(key, (map.get(key) ?? 0) + t.montant);
  }
  return [...map.entries()].map(([nom, montant]) => ({ nom, montant })).sort((a, b) => b.montant - a.montant);
}

// Série mensuelle sur n mois (revenus reçus / dépenses / épargne versée)
export function serieMensuelle(e: Etat, nbMois: number): Array<{ cle: string; revenus: number; depenses: number; epargne: number }> {
  const aujD = parseISO(aujourdhui());
  const res = [];
  for (let k = nbMois - 1; k >= 0; k--) {
    const d = new Date(aujD.getFullYear(), aujD.getMonth() - k, 1);
    const cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const f = fenetreMois(iso(new Date(d.getFullYear(), d.getMonth(), e.reglages.debutMois)), e.reglages.debutMois);
    let rev = 0, dep = 0, epa = 0;
    for (const t of revenus(e)) if (dansFenetre(t.date, f) && estRecu(t)) rev += t.montant;
    for (const t of depenses(e)) if (dansFenetre(t.date, f)) dep += t.montant;
    epa = epargneNette(e, f);
    res.push({ cle, revenus: arrondi(rev), depenses: arrondi(dep), epargne: epa });
  }
  return res;
}

export function evolutionSolde(e: Etat, nbMois: number): Array<{ cle: string; solde: number }> {
  const serie = serieMensuelle(e, nbMois);
  const { total } = soldesTotaux(e);
  // marche arrière depuis le solde actuel
  const res: Array<{ cle: string; solde: number }> = [];
  let s = total;
  for (let i = serie.length - 1; i >= 0; i--) {
    const m = serie[i];
    res.unshift({ cle: m.cle, solde: s });
    s += m.depenses - m.revenus;
  }
  return res;
}

export function serieEpargne(e: Etat, nbMois: number): Array<{ cle: string; cumul: number }> {
  const serie = serieMensuelle(e, nbMois);
  const total = epargneNette(e, { debut: "0000-01-01", fin: aujourdhui() });
  const res: Array<{ cle: string; cumul: number }> = [];
  let s = total;
  for (let i = serie.length - 1; i >= 0; i--) {
    res.unshift({ cle: serie[i].cle, cumul: s });
    s -= serie[i].epargne;
  }
  return res;
}

export function depensesParJour(e: Etat, f: Fenetre): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of depenses(e)) {
    if (!dansFenetre(t.date, f)) continue;
    map.set(t.date, (map.get(t.date) ?? 0) + t.montant);
  }
  return map;
}

export function epargneNette(e: Etat, f: Fenetre): number {
  const savings = new Set(e.comptes.filter(c => c.type === 'épargne').map(c => c.id));
  const transfers = e.transactions.filter(t => t.type === 'transfert' && t.date <= aujourdhui() && dansFenetre(t.date, f));
  const cash = transfers.map(t => t.montant * (Number(savings.has(t.compteDestId ?? '')) - Number(savings.has(t.compteId))));
  // Affectations sur compte épargne déjà couvertes par les transferts : pas de double comptage.
  const allocations = e.mouvements.filter(m => !m.prevu && !savings.has(m.compteId ?? '') && m.date <= aujourdhui() && dansFenetre(m.date, f))
    .map(m => m.montant * (m.type === 'retrait' ? -1 : 1));
  return somme([...cash, ...allocations]);
}

export function resumePeriode(e: Etat, f: Fenetre) {
  const rev = revenusMois(e, f), dep = depensesMois(e, f), epa = epargneNette(e, f);
  const attendu = somme(revenus(e).filter(t => !estRecu(t) && dansFenetre(t.date, f)).map(t => t.montant));
  return { rev, dep, epa, attendu, net: somme([rev, -dep, -epa]), taux: rev > 0 ? epa / rev * 100 : null };
}

export function previsions(e: Etat) {
  const auj = aujourdhui();
  const f = fenetreMois(auj, e.reglages.debutMois);
  const joursEcoules = Math.max(1, joursRestants(f.debut, auj) + 1);
  const joursRest = Math.max(0, joursRestants(auj, f.fin));
  const variables = somme(depenses(e).filter(t => !t.abonnementId && dansFenetre(t.date, f)).map(t => t.montant));
  const rythme = variables / joursEcoules;
  const prelevements = somme(prochainsAbonnements(e, joursRest).map(({abo}) => abo.montant));
  const depFutures = somme(e.transactions.filter(t => t.type === 'depense' && !estRecu(t) && t.date <= f.fin && !t.abonnementId).map(t => t.montant));
  const estimees = Math.max(depFutures, arrondi(joursRest * rythme));
  const revPrevus = somme(revenusPrevus(e).filter(r => r.date <= f.fin).map(r => r.montant));
  const depPrevues = somme([depensesMois(e, f), estimees, prelevements]);
  return { depPrevues, soldeFinMois: somme([soldesTotaux(e).total, revPrevus, -prelevements, -estimees]), rythme, joursRest, prelevements, revPrevus, estimees };
}

export function payerAbonnement(e: Etat, id: string, date: string): Etat {
  const abo = e.abonnements.find(a => a.id === id);
  if (!abo || !abo.actif || date !== abo.prochaineEcheance || date > aujourdhui() || e.transactions.some(t => t.abonnementId === id && (t.echeanceId === date || t.date === date))) return e;
  const t: Transaction = { id: 'abo:' + id + ':' + date, type: 'depense', montant: abo.montant, date: aujourdhui(), categorieId: abo.categorieId, compteId: abo.compteId, abonnementId: id, echeanceId: date, note: 'Échéance ' + abo.nom, moyenPaiement: 'Prélèvement', createdAt: new Date().toISOString() };
  return {...e, transactions: [...e.transactions, t], abonnements: e.abonnements.map(a => a.id === id ? {...a, jourAncre:a.jourAncre??parseISO(date).getDate(), prochaineEcheance: avancerEcheance(date,a.frequence,a.jourAncre??parseISO(date).getDate())} : a)};
}

// Solde total (tous comptes) à une date donnée
export function soldeALaDate(e: Etat, date: string): number {
  let s = 0;
  for (const c of e.comptes) s += c.soldeInitial;
  for (const t of e.transactions) {
    if (t.date > date) continue;
    if (t.type === 'revenu' && estRecu(t)) s += t.montant;
    else if (t.type === 'depense' && estRecu(t)) s -= t.montant;
  }
  return arrondi(s);
}

export function moyennePeriodes(e: Etat, f: Fenetre) {
  const dep = depensesMois(e, f);
  const jours = Math.max(1, joursRestants(f.debut, f.fin) + 1);
  return {
    jour: dep / jours,
    semaine: (dep / jours) * 7,
    mois: (dep / jours) * 30.44,
  };
}

export function plusGrosseDepense(e: Etat, f: Fenetre): Transaction | null {
  let max: Transaction | null = null;
  for (const t of depenses(e)) {
    if (!dansFenetre(t.date, f)) continue;
    if (!max || t.montant > max.montant) max = t;
  }
  return max;
}

/* ---------- Dettes ---------- */

export function resteDette(e: Etat, detteId: string): number {
  const d = e.dettes.find((x) => x.id === detteId);
  if (!d) return 0;
  const paye = e.remboursements.filter((r) => r.detteId === detteId).reduce((s, r) => s + r.montant, 0);
  return Math.max(0, d.montantTotal - paye);
}

export function dettesReseau(e: Etat) {
  let prete = 0, emprunte = 0;
  for (const d of e.dettes) {
    const reste = resteDette(e, d.id);
    if (d.sens === 'prete') prete += reste;
    else emprunte += reste;
  }
  return { prete, emprunte, net: prete - emprunte };
}

export { daysInMonth };
