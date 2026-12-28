import { Platform,TextInput } from 'react-native';
import { configLock } from '../lib/lock';
import { planifierRappels } from '../lib/notifs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { message, confirmer, exporterFichier } from '../lib/platform';
import { validerSauvegarde } from '../lib/persistence';
import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, Switch, ActivityIndicator, Share, Alert } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEtat, useStore } from '../lib/store';
import { useTheme, PALETTES_CAT } from '../lib/ui';
import { Carte, TitreSection, Champ, SelectChamp, Bouton, Modale } from '../lib/components';
import { etatVide, etatDemo } from '../lib/store';
import { aujourdhui } from '../lib/format';

export default function ParametresEcran() {
  const e = useEtat();
  const c = useTheme();
  const router = useRouter();
  const store = useStore();
  const maj = store.maj;
  const reset = store.reset;
  const importerEtat = store.import;  const [pinModale, setPinModale] = useState(false);
  const [pinSaisi, setPinSaisi] = useState('');
  const [lockModal,setLockModal]=useState(false);const [currentPin,setCurrentPin]=useState('');const [newPin,setNewPin]=useState('');const [bio,setBio]=useState(false);
  const [importModale, setImportModale] = useState(false);
  const [importTexte, setImportTexte] = useState('');

  if (!e) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const setReg = (p: Partial<typeof e.reglages>) => {
    maj((b) => ({ ...b, reglages: { ...b.reglages, ...p } }));
  };

  const exporter = async () => {
    try { await exporterFichier('orveo-sauvegarde.json', JSON.stringify(e,null,2), 'application/json'); } catch { message('Export impossible','Réessayez.'); }
  };

  const importer = () => {
    try {
      const lu = JSON.parse(importTexte);
      if (!lu || typeof lu !== 'object' || !Array.isArray(lu.comptes)) throw new Error('format');
      const valide = validerSauvegarde(lu);
      confirmer('Restaurer la sauvegarde', 'Les données locales actives seront remplacées. Exportez-les avant de poursuivre.', () => { importerEtat(valide); setImportModale(false); setImportTexte(''); });
    } catch {
      message('Import impossible', 'Le texte collé ne ressemble pas à une sauvegarde valide.');
    }
  };

  const reinitialiser = (mode: 'vide' | 'demo') => {
    confirmer(mode === 'demo' ? 'Démonstration' : 'Réinitialiser',
      mode === 'demo' ? 'Ouvrir un espace de démonstration isolé. Vos données restent intactes.' : e.reglages.demoChargee ? 'Quitter la démonstration et revenir à vos données ?' : 'Cette action efface les données locales actives. Vérifiez votre sauvegarde.',
      () => { reset(mode); router.replace('/'); });
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => router.back()}>
          <Lucide.ChevronLeft size={20} color={c.texte} />
        </TouchableOpacity>
        <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800', flex: 1 }}>Paramètres</Text>
      </View>

      <Carte>
        <TitreSection texte="Apparence" />
        <SelectChamp
          label="Thème"
          value={e.reglages.theme}
          options={[{ valeur: 'clair', label: 'Clair' }, { valeur: 'sombre', label: 'Sombre' }, { valeur: 'systeme', label: 'Appareil' }]}
          onChange={(v) => setReg({ theme: v })}
        />
        <Text style={{color:c.texteSecond}}>Devise du registre : {e.reglages.devise}. Les conversions ne sont pas prises en charge.</Text>
        <SelectChamp
          label="Début du mois budgétaire"
          value={String(e.reglages.debutMois) as any}
          options={[{ valeur: '1', label: 'Le 1er' }, { valeur: '25', label: 'Le 25 (ex. salaire)' }, { valeur: '28', label: 'Le 28' }]}
          onChange={(v) => setReg({ debutMois: parseInt(v, 10) })}
        />
      </Carte>

      <Carte>
        <TitreSection texte="Profil et confidentialité" />
        <Champ label="Votre prénom (facultatif)" value={e.reglages.profil ?? ''} onChange={v=>setReg({profil:v})}/>
        <Text style={{color:c.texteSecond,lineHeight:20}}>Mode local : données sur cet appareil. Sur mobile natif, le verrou facultatif protège l’ouverture de l’interface ; il ne chiffre pas le registre. Sur web, utilisez le verrou de votre appareil.</Text>
        {Platform.OS!=='web'&&<Bouton label="Configurer le PIN / la biométrie" variante="secondaire" onPress={()=>setLockModal(true)}/>}
        <Text style={{color:c.texteSecond,marginTop:8}}>Connexion Google et sauvegarde Neon : disponibles lorsque le serveur est configuré.</Text><Bouton label="Compte Google / synchronisation" onPress={()=>router.push('/connexion')}/>
      </Carte>

      <Carte><TitreSection texte="Alertes dans l’application"/>
        {([['budget','Budgets'],['abonnement','Abonnements'],['revenu','Revenus attendus'],['objectif','Objectifs']] as const).map(([k,label])=><View key={k} style={st.switchRow}><Text style={{flex:1,color:c.texte}}>{label}</Text><Switch value={e.reglages.notifications?.[k]!==false} onValueChange={v=>setReg({notifications:{budget:true,abonnement:true,revenu:true,objectif:true,...e.reglages.notifications,[k]:v}})}/></View>)}
        <View style={st.switchRow}><Text style={{flex:1,color:c.texte}}>Rappel quotidien (20h)</Text><Switch value={e.reglages.rappelQuotidien} onValueChange={v=>setReg({rappelQuotidien:v})}/></View>
        <Bouton label="Autoriser / actualiser les rappels système" variante="secondaire" onPress={async()=>{try{message("Rappels",await planifierRappels(e,true))}catch{message("Rappels indisponibles","Vérifiez les autorisations de l’appareil.")}}}/>
        <Text style={{color:c.texteSecond}}>Les alertes sont consultables à l’ouverture. Les rappels système natifs sont à actualiser après modification des échéances ; sur web, ils ne sont pas activés.</Text>
      </Carte>
      <Carte>
        <TitreSection texte="Données" />
        <View style={{ gap: 8 }}>
          <Bouton label="Exporter la sauvegarde JSON" variante="secondaire" onPress={exporter} />
          <Bouton label="Importer des données" variante="secondaire" onPress={() => setImportModale(true)} />
          <Bouton label="Exporter une ancienne démonstration conservée" variante="secondaire" onPress={async()=>{const old=await AsyncStorage.getItem('orveo-v2-legacy-demo');if(old){const legacy=JSON.parse(old);if(legacy.reglages){legacy.reglages.pinCode=null;legacy.reglages.biometrie=false;}await exporterFichier('orveo-ancien-registre.json',JSON.stringify(legacy,null,2),'application/json');}else message('Aucune archive','Aucune ancienne démonstration enregistrée.');}}/>
          <Bouton label="Charger la démonstration réaliste" variante="secondaire" onPress={() => reinitialiser('demo')} />
          <Bouton label={e.reglages.demoChargee ? "Quitter la démonstration" : "Tout effacer et repartir de zéro"} variante="danger" onPress={() => reinitialiser('vide')} />
        </View>
        {e.reglages.demoChargee && (
          <Text style={{ color: c.alerte, fontSize: 12, marginTop: 10 }}>
            Espace de démonstration isolé. Quittez-le pour revenir à vos données personnelles. Exportez ici toute ancienne donnée mixte à conserver.
          </Text>
        )}
      </Carte>

      <Text style={{ color: c.texteSecond, fontSize: 12, textAlign: 'center', marginTop: 8 }}>
        Orvéo · Stockage local · v1.1
      </Text>

      <Modale visible={lockModal} fermer={()=>setLockModal(false)} titre="Verrou natif">
        <Text style={{color:c.texteSecond}}>Code actuel (laisser vide au premier réglage)</Text>
        <TextInput secureTextEntry value={currentPin} onChangeText={setCurrentPin} keyboardType="number-pad" style={{padding:12,borderColor:c.bordure,borderWidth:1,color:c.texte}}/>
        <Text style={{color:c.texteSecond,marginTop:12}}>Nouveau code (6 chiffres)</Text>
        <TextInput secureTextEntry value={newPin} onChangeText={setNewPin} keyboardType="number-pad" style={{padding:12,borderColor:c.bordure,borderWidth:1,color:c.texte}}/>
        <View style={st.switchRow}><Text style={{flex:1,color:c.texte}}>Biométrie</Text><Switch value={bio} onValueChange={setBio}/></View>
        <Bouton label="Enregistrer" onPress={async()=>{try{await configLock(newPin,currentPin,bio);setLockModal(false);setCurrentPin('');setNewPin('');message('Verrou enregistré','Actif à la prochaine ouverture.')}catch(err){message('Erreur',String(err))}}}/>
        <Bouton label="Désactiver le verrou" variante="secondaire" onPress={async()=>{try{await configLock('',currentPin,false,true);setLockModal(false)}catch(err){message('Erreur',String(err))}}}/>
      </Modale>
      {/* Modale import */}
      <Modale visible={importModale} fermer={() => setImportModale(false)} titre="Importer des données">
        <Text style={{ color: c.texteSecond, fontSize: 13, marginBottom: 10 }}>
          Collez ici la sauvegarde exportée précédemment (le texte entier).
        </Text>
        <Champ label="Sauvegarde" value={importTexte} onChange={setImportTexte} placeholder="{ … }" />
        <Bouton label="Importer" onPress={importer} />
      </Modale>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  retour: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
