import { api, CloudError, type Utilisateur, type Snapshot } from './cloud';
import { genererRecurrences } from './recurrence';
import { exporterFichier } from './platform';
import { View, Text, ActivityIndicator, Pressable } from 'react-native';
import { migrer, validerSauvegarde, VERSION } from './persistence';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Etat } from './types';
import { construireDemo, CATS_DEP, CATS_REV } from './demo';

const CLE = 'orveo-v2';
const LEGACY = 'fintrack-v1';

const CATS = [
  ...CATS_DEP.map(([nom, icone, couleur], i) => ({ id: `cat-d${i + 1}`, nom, icone, couleur, type: 'depense' as const, personnalisee: false })),
  ...CATS_REV.map(([nom, icone, couleur], i) => ({ id: `cat-r${i + 1}`, nom, icone, couleur, type: 'revenu' as const, personnalisee: false })),
];

export const comptesDefaut = [
  { id: 'cpt-courant', nom: 'Compte courant', type: 'courant' as const, couleur: '#1F6F54', icone: 'landmark', soldeInitial: 0, ordre: 0 },
  { id: 'cpt-especes', nom: 'Espèces', type: 'espèces' as const, couleur: '#B97A1F', icone: 'banknote', soldeInitial: 0, ordre: 1 },
];

export const etatVide = (): Etat => ({
  version: VERSION,
  comptes: comptesDefaut.map(c=>({...c})),
  categories: CATS.map(c=>({...c})),
  transactions: [],
  budgets: [],
  abonnements: [],
  objectifs: [],
  mouvements: [],
  dettes: [],
  remboursements: [],
  reglages: {
    devise: 'EUR',
    debutMois: 1,
    theme: 'systeme',
    pinCode: null,
    biometrie: false,
    demoChargee: false,
    rappelQuotidien: false,
    notifications: {budget:true,abonnement:true,revenu:true,objectif:true},
    rapports: [],
  },
});

export const etatDemo = (): Etat => ({
  ...etatVide(),
  ...construireDemo(),
  reglages: { ...etatVide().reglages, demoChargee: true },
});

interface Ctx {
  etat: Etat | null;
  maj: (fn: (brouillon: Etat) => Etat) => void;
  reset: (mode: 'vide' | 'demo') => void;
  import: (e: Etat) => void;
  erreur: string | null;
  cloud: Utilisateur | null;
  sync: string;
  ouvrirCloud: (u:Utilisateur,snapshot:Snapshot,mode:'distant'|'local')=>Promise<void>;
  fermerCloud: ()=>void;
  relancerSync: ()=>void;
}

const StoreCtx = createContext<Ctx>({ etat: null, maj: () => {}, reset: () => {}, import: () => {}, erreur: null, cloud:null,sync:"",ouvrirCloud:async()=>{},fermerCloud:()=>{},relancerSync:()=>{} });

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [demo, setDemo] = useState<Etat | null>(null);
  const [cloud,setCloud]=useState<Utilisateur|null>(null);
  const [distant,setDistant]=useState<Etat|null>(null);
  const [sync,setSync]=useState('');
  const [tick,setTick]=useState(0);
  useEffect(()=>{if(typeof window==='undefined')return; const online=()=>setTick(v=>v+1);window.addEventListener('online',online);return()=>window.removeEventListener('online',online)},[]);
  const revision=useRef('0'), dernier=useRef(''), verrou=useRef(false);
  const latest=useRef<Etat|null>(null);
  useEffect(()=>{latest.current=distant},[distant]);
  const ouvrirCloud=async (u:Utilisateur,snap:Snapshot,mode:'distant'|'local')=>{
    if(mode==='local' && snap.data) throw Error('Un registre distant existe déjà. Téléchargez-le ou exportez-le avant de fusionner manuellement.');
    const data=mode==='local'?etat:(snap.data?migrer(validerSauvegarde(snap.data)):etatVide());
    if(!data)throw Error('Registre local indisponible.');
    revision.current=snap.revision;dernier.current=mode==='distant'&&snap.data?JSON.stringify(data):'';
    const pending=await AsyncStorage.getItem('orveo-pending:'+u.id);
    // Une sauvegarde de travail non synchronisée n'est jamais écrasée automatiquement.
    if(pending) {
      const lu=JSON.parse(pending) as {base:string;data:Etat};
      if(lu.base!==snap.revision)throw Error('Une copie non synchronisée existe. Exportez-la depuis cet appareil avant une reprise.');
      setDistant(migrer(validerSauvegarde(lu.data)));
    } else setDistant(data);
    setDemo(null);setCloud(u);setSync('Prêt');
  };
  const fermerCloud=()=>{setDistant(null);setCloud(null);setSync('');};
  useEffect(()=>{
    if(!cloud||!distant||sync==='Conflit')return;
    const serialized=JSON.stringify(distant);
    if(serialized===dernier.current)return;
    const key='orveo-pending:'+cloud.id;
    void AsyncStorage.setItem(key,JSON.stringify({base:revision.current,data:distant})).catch(()=>setSync('Erreur de sauvegarde locale'));
    const timer=setTimeout(async()=>{
      if(verrou.current)return;
      verrou.current=true;setSync('Synchronisation…');
      try{
        const r=await api<{revision:string}>('/api/snapshot',{method:'PUT',body:JSON.stringify({revision:revision.current,data:distant})});
        revision.current=r.revision;dernier.current=serialized;
        if(latest.current && JSON.stringify(latest.current)!==serialized)await AsyncStorage.setItem(key,JSON.stringify({base:r.revision,data:latest.current}));
        else await AsyncStorage.removeItem(key);setSync('Synchronisé');setTick(v=>v+1);
      }catch(err){
        setSync(err instanceof CloudError&&err.status===409?'Conflit':'Hors ligne ou erreur — réessayer');
      }finally{verrou.current=false}
    },700);
    return()=>clearTimeout(timer);
  },[cloud,distant,tick]);
  useEffect(()=>{
    if(!cloud)return;
    const timer=setInterval(async()=>{
      if(verrou.current||!latest.current||JSON.stringify(latest.current)!==dernier.current)return;
      try{
        const r=await api<Snapshot>('/api/snapshot');
        if(r.revision!==revision.current&&r.data&&latest.current&&JSON.stringify(latest.current)===dernier.current&&!verrou.current){
          const data=migrer(validerSauvegarde(r.data));revision.current=r.revision;dernier.current=JSON.stringify(data);setDistant(data);setSync('Synchronisé');
        }
      }catch{ /* ne pas remplacer un registre accessible hors réseau */ }
    },15000);
    return()=>clearInterval(timer)
  },[cloud]);


  const file = useRef(Promise.resolve());
  const charger = async () => {
    try {
      setErreur(null);
      const current = await AsyncStorage.getItem(CLE);
      const legacy = current === null ? await AsyncStorage.getItem(LEGACY) : null;
      const brut = current ?? legacy;
      let e = brut ? migrer(validerSauvegarde(JSON.parse(brut))) : etatVide();
      // Les anciennes données éventuellement mixtes restent intégralement disponibles.
      if (legacy && e.reglages.demoChargee) {
        setDemo(e);
        e = etatVide();
        await AsyncStorage.setItem('orveo-v2-legacy-demo', legacy);
      }
      await AsyncStorage.setItem(CLE, JSON.stringify(e));
      setEtat(genererRecurrences(e));
    } catch (err) {
      setErreur('Impossible de lire les données locales. Elles n’ont pas été effacées. ' + (err instanceof Error ? err.message : ''));
    }
  };
  useEffect(() => { const timer=setTimeout(()=>void charger(),0);return()=>clearTimeout(timer); }, []);
  const sauver = (e: Etat) => {
    file.current = file.current.catch(()=>{}).then(async () => {
      await AsyncStorage.setItem(CLE, JSON.stringify(e)); setErreur(null);
    }).catch(()=> setErreur('Échec de sauvegarde : exportez vos données avant de fermer.'));
  };
  const actif = demo ?? distant ?? etat;
  const maj = (fn: (brouillon: Etat) => Etat) => {
    if (demo) setDemo(prev=>prev ? genererRecurrences(fn(prev)) : prev);
    else if(cloud) setDistant(prev=>prev?genererRecurrences(fn(prev)):prev);
    else setEtat(prec => prec ? genererRecurrences(fn(prec)) : prec);
  };
  useEffect(() => { if (etat) sauver(etat); }, [etat]);
  const reset = (mode: 'vide' | 'demo') => {
    if (mode === 'demo') { setDemo(etatDemo()); return; }
    if (demo) { setDemo(null); return; }
    if(cloud)setDistant(etatVide());else setEtat(etatVide());
  };
  const importer = (e: Etat) => {
    const fusion = migrer(validerSauvegarde(e));
    if (fusion.reglages.demoChargee) setDemo(fusion);
    else { setDemo(null); if(cloud)setDistant(fusion);else setEtat(fusion); }
  };
  if (!actif) return <View style={{flex:1,justifyContent:'center',alignItems:'center',padding:24,gap:12}}>
    {erreur ? <><Text>{erreur}</Text><Pressable onPress={charger}><Text>Réessayer</Text></Pressable><Pressable onPress={async()=>{try{const raw=await AsyncStorage.getItem(CLE)??await AsyncStorage.getItem(LEGACY);if(raw){let sanitized=raw;try{const found=JSON.parse(raw);if(found.reglages){found.reglages.pinCode=null;found.reglages.biometrie=false;}sanitized=JSON.stringify(found,null,2);}catch{}await exporterFichier("orveo-recuperation.json",sanitized,"application/json");}}catch{setErreur("Export impossible. Les données restent conservées.");}}}><Text>Exporter le registre de récupération</Text></Pressable></> : <ActivityIndicator/>}
  </View>;
  return <StoreCtx.Provider value={{ etat: actif, maj, reset, import: importer, erreur, cloud, sync, ouvrirCloud, fermerCloud, relancerSync:()=>setTick(v=>v+1) }}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  return useContext(StoreCtx);
}

export function useEtat(): Etat {
  const { etat } = useStore();
  return etat!;
}
