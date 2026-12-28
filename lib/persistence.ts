import type { Etat } from './types';
import { dateValide } from './format';
export const VERSION = 2;
const arrays = ['comptes','categories','transactions','budgets','abonnements','objectifs','mouvements','dettes','remboursements'] as const;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
export function validerSauvegarde(input: unknown): Etat {
  if (!record(input) || !record(input.reglages) || ![1,2].includes(Number(input.version))) throw Error('Version ou réglages invalides.');
  for (const key of arrays) {
    const list = input[key];
    if (!Array.isArray(list)) throw Error('Collection manquante : '+key);
    const ids = new Set<string>();
    for (const item of list) {
      if (!record(item) || typeof item.id !== 'string' || !item.id || ids.has(item.id)) throw Error('Identifiant invalide : '+key);
      ids.add(item.id);
      for (const f of ['montant','montantCible','montantTotal','soldeInitial']) if (f in item && (typeof item[f] !== 'number' || !Number.isFinite(item[f]) || Math.abs(item[f])>1e10 || (f !== 'soldeInitial' && item[f]<=0))) throw Error('Montant invalide : '+key);
      for (const f of ['date','prochaineEcheance','dateLimite','echeance','finEssai','dateRenouvellement']) if (item[f] != null && item[f] !== '' && (typeof item[f] !== 'string' || !dateValide(item[f]))) throw Error('Date invalide : '+key);
    }
  }
  const e = input as unknown as Etat;
  if (!Number.isInteger(e.reglages.debutMois) || e.reglages.debutMois < 1 || e.reglages.debutMois > 28 ||
      !['clair','sombre','systeme'].includes(e.reglages.theme) || !/^[A-Z]{3}$/.test(e.reglages.devise) || !Array.isArray(e.reglages.rapports)) throw Error('Préférences invalides.');
  for (const t of e.transactions) {
    if (!['revenu','depense','transfert'].includes(t.type) || !dateValide(t.date) || !(t.montant>0) || !e.comptes.some(c=>c.id===t.compteId)) throw Error('Transaction invalide ou compte absent.');
    if (t.type==='transfert' && (t.compteDestId===t.compteId || !e.comptes.some(c=>c.id===t.compteDestId))) throw Error('Destination de transfert invalide.');
  }
  const comptes = new Set(e.comptes.map(c=>c.id)), categories = new Set(e.categories.map(c=>c.id));
  const objectifs = new Set(e.objectifs.map(o=>o.id)), dettes = new Set(e.dettes.map(d=>d.id));
  const freq = ['hebdomadaire','mensuel','trimestriel','annuel'];
  if(e.comptes.some(c=>typeof c.nom!=='string'||!['espèces','courant','épargne','carte','autre'].includes(c.type)||!Number.isFinite(c.soldeInitial))) throw Error('Compte invalide.');
  if(e.categories.some(c=>typeof c.nom!=='string'||!['depense','revenu'].includes(c.type)))throw Error('Catégorie invalide.');
  if(e.budgets.some(b=>!(b.montant>0)||!['hebdomadaire','mensuel','annuel'].includes(b.periode)||b.categorieId&&!categories.has(b.categorieId)))throw Error('Budget invalide.');
  if(e.abonnements.some(a=>!(a.montant>0)||typeof a.nom!=='string'||!comptes.has(a.compteId)||!freq.includes(a.frequence)||!dateValide(a.prochaineEcheance)))throw Error('Abonnement invalide.');
  if(e.objectifs.some(o=>!(o.montantCible>0)||typeof o.nom!=='string'))throw Error('Objectif invalide.');
  if(e.mouvements.some(m=>!(m.montant>0)||!objectifs.has(m.objectifId)||!['versement','retrait'].includes(m.type)||!dateValide(m.date)||m.compteId&&!comptes.has(m.compteId)))throw Error('Mouvement invalide.');
  if(e.dettes.some(d=>!(d.montantTotal>0)||typeof d.personne!=='string'||!['prete','emprunte'].includes(d.sens)))throw Error('Dette invalide.');
  if(e.remboursements.some(r=>!(r.montant>0)||!dettes.has(r.detteId)||!dateValide(r.date)))throw Error('Remboursement invalide.');
  return e;
}
// Ne réécrit pas le registre historique ; les prix restent en euros, arrondis aux centimes lors des calculs.
export function migrer(input: Etat): Etat {
  return {...input, version: VERSION, reglages: {...input.reglages, pinCode: null, biometrie: false,
    notifications: input.reglages.notifications ?? {budget:true,abonnement:true,revenu:true,objectif:true}}};
}
