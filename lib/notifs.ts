import {Platform} from 'react-native';
import type {Etat} from './types';
import {prochainsAbonnements,revenusPrevus,alertes} from './calc';
import {parseISO,addDays,aujourdhui} from './format';
export async function planifierRappels(e:Etat,permission=false):Promise<string>{
 if(e.reglages.demoChargee)return 'Les notifications de démonstration sont désactivées.';
 if(Platform.OS==='web')return 'Sur le web, les rappels sont visibles dans l’application. Les notifications en arrière-plan ne sont pas activées.';
 const n=await import('expo-notifications');
 if(Platform.OS==='android')await n.setNotificationChannelAsync('orveo',{name:'Rappels Orvéo',importance:n.AndroidImportance.DEFAULT});
 let p=await n.getPermissionsAsync();if(permission&&!p.granted)p=await n.requestPermissionsAsync();
 if(!p.granted)return 'Autorisation refusée ou indisponible.';
 for(const item of await n.getAllScheduledNotificationsAsync())if(item.identifier.startsWith('orveo:'))await n.cancelScheduledNotificationAsync(item.identifier);
 if(e.reglages.demoChargee)return 'Les notifications de démonstration sont désactivées.';
 const schedule=async(id:string,title:string,trigger:Parameters<typeof n.scheduleNotificationAsync>[0]['trigger'])=>{await n.scheduleNotificationAsync({identifier:'orveo:'+id,content:{title:'Orvéo',body:title},trigger})};
 const datetime=(s:string)=>{const d=parseISO(s);d.setHours(9);return d};
 const date=async(id:string,title:string,d:Date)=>{if(d.getTime()>Date.now())await schedule(id,title,{type:n.SchedulableTriggerInputTypes.DATE,date:d,channelId:'orveo'})};
 if(e.reglages.rappelQuotidien)await schedule('daily','Pensez à enregistrer vos dépenses.',{type:n.SchedulableTriggerInputTypes.DAILY,hour:20,minute:0,channelId:'orveo'});
 if(e.reglages.notifications?.abonnement!==false)for(const {abo,date:due} of prochainsAbonnements(e,31).slice(0,20))await date('abo:'+abo.id+':'+due,'Une échéance est à vérifier.',addDays(datetime(due),-abo.joursRappel));
 if(e.reglages.notifications?.revenu!==false)for(const r of revenusPrevus(e).slice(0,15))await date('rev:'+r.id,'Un revenu est attendu.',datetime(r.date));
 if(e.reglages.notifications?.objectif!==false)for(const m of e.mouvements.filter(m=>m.prevu).slice(0,15))await date('obj:'+m.id,'Un versement d’épargne est prévu.',datetime(m.date));
 return 'Rappels programmés sur cet appareil (dans les limites du système).';
}
