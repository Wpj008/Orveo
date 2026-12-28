import type { Etat, Transaction, MouvementEpargne } from './types';
import { addDays,addMonths,iso,parseISO,aujourdhui,dateValide } from './format';
export function genererRecurrences(e: Etat, horizon = iso(addDays(parseISO(aujourdhui()),31))): Etat {
  const exists = new Set([...e.transactions.map(t=>t.id),...(e.occurrencesIgnorees??[])]);
  const additions: Transaction[]=[];
  for(const t of e.transactions) {
    if(!t.recurrente||!t.frequence||!dateValide(t.date)||t.type==='transfert')continue;
    for(let i=1;i<=520;i++){
      const n=t.frequence==='hebdomadaire'?iso(addDays(parseISO(t.date),7*i)):iso(addMonths(parseISO(t.date),i*(t.frequence==='annuel'?12:t.frequence==='trimestriel'?3:1)));
      if(n>horizon)break;
      const id='rec:'+t.id+':'+n;
      if(exists.has(id))continue;
      exists.add(id);
      additions.push({...t,id,date:n,recu:false,recurrente:false,frequence:null,createdAt:t.createdAt,abonnementId:null,echeanceId:undefined});
    }
  }
  const mouvements:MouvementEpargne[]=[];
  const existM=new Set([...e.mouvements.map(m=>m.id),...(e.occurrencesIgnorees??[])]);
  for(const m of e.mouvements){
    if(!m.recurrente||!m.frequence||!dateValide(m.date))continue;
    for(let i=1;i<=520;i++){
      const n=m.frequence==='hebdomadaire'?iso(addDays(parseISO(m.date),7*i)):iso(addMonths(parseISO(m.date),i*(m.frequence==='annuel'?12:m.frequence==='trimestriel'?3:1)));
      if(n>horizon)break;const id='rec-m:'+m.id+':'+n;
      if(existM.has(id))continue;existM.add(id);mouvements.push({...m,id,date:n,prevu:true,recurrente:false,frequence:null});
    }
  }
  return additions.length||mouvements.length?{...e,transactions:[...e.transactions,...additions],mouvements:[...e.mouvements,...mouvements]}:e;
}
