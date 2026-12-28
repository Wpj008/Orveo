import React,{useEffect,useState} from 'react';
import {View,Text,ScrollView,Platform,Image} from 'react-native';
import {useRouter} from 'expo-router';
import {useStore,useEtat} from '../lib/store';
import {useTheme} from '../lib/ui';
import {api,connexionNative,nativeGoogleDisponible,type Snapshot,type Utilisateur} from '../lib/cloud';
import {Carte,Bouton,TitreSection} from '../lib/components';
import {message,confirmer,exporterFichier} from '../lib/platform';
import AsyncStorage from '@react-native-async-storage/async-storage';
export default function Connexion(){
 const c=useTheme(),router=useRouter(),store=useStore(),etat=useEtat();
 const [user,setUser]=useState<Utilisateur|null>(null),[snap,setSnap]=useState<Snapshot|null>(null),[dispo,setDispo]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState('');
 const charger=async()=>{
  setBusy(true);setError('');
  try{
   if(Platform.OS!=='web'&&!nativeGoogleDisponible()){setError('Google nécessite un development build configuré. Le mode local reste utilisable.');return}
   const config=await api<{google:boolean}>('/api/config');setDispo(config.google);
   if(config.google){try{setUser(await api<Utilisateur>('/api/me'));setSnap(await api<Snapshot>('/api/snapshot'))}catch{setUser(null)}}
  }catch{setError('Le backend est indisponible. Mode local accessible.')}finally{setBusy(false)}
 };
 useEffect(()=>{const timer=setTimeout(()=>void charger(),0);return()=>clearTimeout(timer)},[]);
 const ouvrir=async(mode:'local'|'distant')=>{if(!user||!snap)return;try{await store.ouvrirCloud(user,snap,mode);router.replace('/')}catch(err){message('Synchronisation',err instanceof Error?err.message:'Impossible de continuer.')}};
 const logout=()=>confirmer('Déconnexion','Exportez toute modification non synchronisée. Votre espace local reste distinct.',async()=>{try{await api('/api/logout',{method:'POST'});store.fermerCloud();setUser(null);setSnap(null)}catch{message('Déconnexion impossible','Connexion réseau nécessaire.')}});
 const supprimer=()=>confirmer('Supprimer le compte','Le registre distant et toutes les sessions seront supprimés définitivement. Les sauvegardes locales déjà exportées restent sur vos appareils.',async()=>{try{await api('/api/account',{method:'DELETE',body:JSON.stringify({confirmation:'SUPPRIMER'})});if(user)await AsyncStorage.removeItem('orveo-pending:'+user.id);store.fermerCloud();setUser(null);setSnap(null)}catch{message('Suppression impossible','Réessayez avec le réseau.')}});
 return <ScrollView style={{flex:1,backgroundColor:c.fond}} contentContainerStyle={{width:'100%',maxWidth:620,alignSelf:'center',padding:24,paddingTop:48}}>
 <Image source={require('../assets/images/orveo-logo.webp')} style={{width:70,height:70}} resizeMode="contain"/>
 <Text style={{fontWeight:'800',fontSize:28,color:c.texte,marginVertical:14}}>Votre espace Orvéo</Text>
 <Carte><TitreSection texte={store.cloud?'Compte connecté':user?'Compte Google identifié':'Bienvenue'}/>
 {busy?<Text style={{color:c.texte}}>Chargement…</Text>:error?<Text style={{color:c.texteSecond}}>{error}</Text>:null}
 {!user&&!store.cloud&&<><Text style={{color:c.texteSecond,marginBottom:12}}>Vous pouvez gérer vos finances en mode local, ou associer un compte Google pour sauvegarder votre registre dans Neon.</Text>
 {dispo&&<Bouton label="Continuer avec Google" onPress={async()=>{if(Platform.OS==='web')window.location.assign('/auth/google');else try{await connexionNative();await charger()}catch(err){message('Connexion impossible',err instanceof Error?err.message:'Réessayez.')}}}/>}
 {!dispo&&!busy&&<Text style={{color:c.texteSecond}}>Google nécessite la configuration du serveur (voir documentation).</Text>}</>}
 {(user||store.cloud)&&<><Text style={{color:c.texte,fontWeight:'700'}}>{(store.cloud??user)?.name}</Text><Text style={{color:c.texteSecond}}>{(store.cloud??user)?.email}</Text></>}
 {store.cloud?<><Text style={{color:c.texteSecond,marginVertical:12}}>{store.sync}</Text><Bouton label="Réessayer la synchronisation" onPress={store.relancerSync}/><Bouton label="Exporter le registre actif" variante="secondaire" onPress={()=>void exporterFichier('orveo-compte.json',JSON.stringify(etat,null,2),'application/json')}/>{store.sync==='Conflit'&&<Bouton label="Recharger le registre distant" variante="danger" onPress={()=>confirmer('Reprendre la version distante','Exportez votre copie active avant de poursuivre : cette action abandonne les changements locaux non synchronisés.',async()=>{try{if(!store.cloud)return;const remote=await api<Snapshot>('/api/snapshot');await AsyncStorage.removeItem('orveo-pending:'+store.cloud.id);await store.ouvrirCloud(store.cloud,remote,'distant');message('Registre distant ouvert','Vous pouvez réintégrer manuellement vos changements depuis l’export.')}catch(err){message('Erreur',String(err))}})}/>}</>:user&&snap?<><Text style={{color:c.texteSecond,marginVertical:12}}>{snap.data?'Un registre distant est disponible.':'Aucun registre distant. Votre espace local contient '+etat.transactions.length+' transactions.'}</Text><Bouton label={snap.data?'Ouvrir mon registre distant':'Créer un registre distant vide'} onPress={()=>void ouvrir('distant')}/>{!snap.data&&!etat.reglages.demoChargee&&<Bouton label="Copier mes données locales vers mon compte" variante="secondaire" onPress={()=>confirmer('Rattacher les données','Copier les comptes, transactions, budgets et objectifs locaux dans ce compte ?',()=>void ouvrir('local'))}/>}
 <Bouton label="Exporter une copie locale en attente" variante="secondaire" onPress={async()=>{const p=await AsyncStorage.getItem('orveo-pending:'+user.id);if(p)await exporterFichier('orveo-copie-en-attente.json',JSON.stringify(JSON.parse(p).data,null,2),'application/json');else message('Aucune copie','Aucune modification en attente.')}}/><Bouton label="Abandonner la copie en attente" variante="danger" onPress={()=>confirmer('Abandonner la copie locale','Exportez d’abord la copie en attente : ses changements seront perdus.',async()=>{await AsyncStorage.removeItem('orveo-pending:'+user.id);await charger()})}/></>:null}
 {(user||store.cloud)&&<><Bouton label="Déconnexion" variante="secondaire" onPress={logout}/><Bouton label="Supprimer mon compte" variante="danger" onPress={supprimer}/></>}
 </Carte><Bouton label={store.cloud?'Retour à mon registre':'Continuer dans l’application'} variante="secondaire" onPress={()=>router.replace('/')}/>
 </ScrollView>
}
