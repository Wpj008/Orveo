import type { Etat, Transaction } from './types';
export const htmlSafe = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const champ = (value: string) => '"'+( /^[=+\-@\t\r]/.test(value) ? "'"+value : value ).replace(/"/g,'""')+'"';
export function csvTransactions(e: Etat, transactions: Transaction[]): string {
  const compte = (id?: string|null) => e.comptes.find(c=>c.id===id)?.nom ?? '';
  return '\uFEFF'+['type;date;montant;statut;categorie;source;compte;destination;moyen;lieu;note',
    ...transactions.map(t => [t.type,t.date,t.montant.toFixed(2).replace('.',','),t.type==='revenu'&&t.recu===false?'prévu':t.date>new Date().toISOString().slice(0,10)?'futur':'enregistré',e.categories.find(c=>c.id===t.categorieId)?.nom??'',t.source??'',compte(t.compteId),compte(t.compteDestId),t.moyenPaiement??'',t.lieu??'',t.note??''].map(champ).join(';'))].join('\r\n');
}
