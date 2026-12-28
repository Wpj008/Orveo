import { message } from './platform';
import { dateValide } from './format';
import React, { useState } from 'react';
import { View, Text, Switch, Platform, Image } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from './store';
import { Carte, Champ, SelectChamp, SelecteurCategorie, Bouton, Modale, Chip } from './components';
import { uid, aujourdhui, parseMontant } from './format';
import { SOURCES_REVENU, MOYENS_PAIEMENT } from './types';
import type { Transaction, Frequence } from './types';

const FREQS: Array<{ valeur: Frequence; label: string }> = [
  { valeur: 'hebdomadaire', label: 'Hebdo' },
  { valeur: 'mensuel', label: 'Mensuel' },
  { valeur: 'trimestriel', label: 'Trim.' },
  { valeur: 'annuel', label: 'Annuel' },
];

export function ChampsCompte({
  compteId, onChange,
}: { compteId: string | null; onChange: (id: string) => void }) {
  const e = useEtat();
  const c = useEtat().reglages;
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', marginBottom: 6, color: '#67706B' }}>Compte</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {e.comptes.filter(c=>!c.archive).map((cpt) => (
          <Chip key={cpt.id} label={cpt.nom} actif={compteId === cpt.id} onPress={() => onChange(cpt.id)} couleur={cpt.couleur} />
        ))}
      </View>
    </View>
  );
}

export function FormulaireTransaction({
  visible, fermer, type, init, onComplete,
}: {
  visible: boolean;
  fermer: () => void;
  type: 'depense' | 'revenu' | 'transfert';
  init?: Transaction | null;
  onComplete?: () => void;
}) {
  const e = useEtat();
  const { maj } = useStore();
  const [montant, setMontant] = useState(init ? String(init.montant) : '');
  const [date, setDate] = useState(init?.date ?? aujourdhui());
  const [categorieId, setCategorieId] = useState<string | null>(init?.categorieId ?? null);
  const [sousCategorie, setSousCategorie] = useState(init?.sousCategorie ?? '');
  const [compteId, setCompteId] = useState(init?.compteId ?? e.comptes.find(c=>!c.archive)?.id ?? '');
  const [compteDestId, setCompteDestId] = useState(init?.compteDestId ?? e.comptes[1]?.id ?? e.comptes[0]?.id ?? '');
  const [moyenPaiement, setMoyenPaiement] = useState(init?.moyenPaiement ?? 'Carte');
  const [lieu, setLieu] = useState(init?.lieu ?? '');
  const [justificatif,setJustificatif]=useState(init?.justificatif??null);
  const choisirPhoto=async()=>{try{const ImagePicker=await import('expo-image-picker');const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],base64:true,quality:0.4});if(result.canceled)return;const data=result.assets[0]?.base64;if(!data||data.length>500000)return message('Image trop lourde','Choisissez une image plus petite (375 Ko environ).');setJustificatif('data:image/jpeg;base64,'+data)}catch{message('Image indisponible','Réessayez ou continuez sans justificatif.')}};
  const [note, setNote] = useState(init?.note ?? '');
  const [source, setSource] = useState(init?.source ?? 'Salaire');
  const [recu, setRecu] = useState(init?.recu ?? true);
  const [recurrente, setRecurrente] = useState(init?.recurrente ?? false);
  const [frequence, setFrequence] = useState<Frequence>(init?.frequence ?? 'mensuel');

  const titre = type === 'depense' ? 'Nouvelle dépense' : type === 'revenu' ? 'Nouveau revenu' : 'Nouveau transfert';

  const valider = () => {
    const m = parseMontant(montant);
    if (m <= 0 || !dateValide(date)) return message('Saisie invalide','Montant positif et date AAAA-MM-JJ valide requis.');
    if (!e.comptes.some(c=>c.id===compteId&&!c.archive)) return message('Compte requis','Sélectionnez un compte actif.');
    if (type !== 'transfert' && !e.categories.some(c=>c.id===categorieId&&c.type===type)) return message('Catégorie requise','Sélectionnez une catégorie.');
    if (type==='transfert' && (compteDestId===compteId || !e.comptes.some(c=>c.id===compteDestId&&!c.archive))) return message('Transfert invalide','Choisissez deux comptes différents.');

    maj((b) => {
      const t: Transaction = {
        id: init?.id ?? uid(),
        type,
        montant: m,
        date,
        categorieId: type === 'transfert' ? null : categorieId,
        sousCategorie: sousCategorie || null,
        compteId,
        compteDestId: type === 'transfert' ? (compteDestId === compteId ? null : compteDestId) : null,
        moyenPaiement: type === 'depense' ? moyenPaiement : null,
        lieu: lieu || null,
        note: note || null,
        source: type === 'revenu' ? source : null,
        recu: type !== 'transfert' ? recu : undefined,
        recurrente,
        frequence: recurrente ? frequence : null,
        justificatif,
        abonnementId: init?.abonnementId ?? null,
        echeanceId: init?.echeanceId,
        createdAt: init?.createdAt ?? new Date().toISOString(),
      };
      const autre = init ? b.transactions.filter((x) => x.id !== init.id) : b.transactions;
      return { ...b, transactions: [...autre, t] };
    });
    onComplete?.();
    fermer();
  };

  const cptDest = e.comptes.filter((x) => x.id !== compteId && !x.archive);

  return (
    <Modale visible={visible} fermer={fermer} titre={titre}>
      <Champ label="Montant (€)" value={montant} onChange={setMontant} keyboardType="decimal" autoFocus placeholder="0,00" />
      <Champ label="Date (AAAA-MM-JJ)" value={date} onChange={setDate} placeholder={aujourdhui()} />

      {type !== 'transfert' && (
        <SelecteurCategorie categories={e.categories} valeurId={categorieId} onChange={setCategorieId} type={type} />
      )}

      {type === 'depense' && (
        <>
          <Champ label="Sous-catégorie (facultatif)" value={sousCategorie} onChange={setSousCategorie} placeholder="ex. légumes" />
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', marginBottom: 6, color: '#67706B' }}>Moyen de paiement</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {MOYENS_PAIEMENT.map((m) => (
                <Chip key={m} label={m} actif={moyenPaiement === m} onPress={() => setMoyenPaiement(m)} />
              ))}
            </View>
          </View>
          <Champ label="Lieu (facultatif)" value={lieu} onChange={setLieu} placeholder="ex. Super U" />
        </>
      )}

      {type === 'revenu' && (
        <>
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 12, fontWeight: '600', marginBottom: 6, color: '#67706B' }}>Source</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {SOURCES_REVENU.map((s) => (
                <Chip key={s} label={s} actif={source === s} onPress={() => setSource(s)} />
              ))}
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: '#1D2B24', fontWeight: '600' }}>Déjà reçu</Text>
            <Switch value={recu} onValueChange={setRecu} />
          </View>
        </>
      )}

      {type==='depense' && <View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:12}}><Text>Déjà payée</Text><Switch value={recu} onValueChange={setRecu}/></View>}
      <ChampsCompte compteId={compteId} onChange={setCompteId} />

      {type === 'transfert' && cptDest.length > 0 && (
        <View style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', marginBottom: 6, color: '#67706B' }}>Vers le compte</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {cptDest.map((cpt) => (
              <Chip key={cpt.id} label={cpt.nom} actif={compteDestId === cpt.id} onPress={() => setCompteDestId(cpt.id)} couleur={cpt.couleur} />
            ))}
          </View>
        </View>
      )}

      {type !== 'transfert' && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text style={{ color: '#1D2B24', fontWeight: '600' }}>Récurrent</Text>
          <Switch value={recurrente} onValueChange={setRecurrente} />
        </View>
      )}
      {recurrente && type !== 'transfert' && (
        <SelectChamp label="Fréquence" value={frequence} options={FREQS} onChange={setFrequence} />
      )}

      <Champ label="Note (facultatif)" value={note} onChange={setNote} placeholder="détail…" />

      {type!=='transfert'&&<><Bouton label={justificatif?'Changer le justificatif':'Joindre une photo (facultatif)'} variante="secondaire" onPress={()=>void choisirPhoto()}/>{justificatif?.startsWith('data:image/')&&<><Image source={{uri:justificatif}} style={{width:'100%',height:160}} resizeMode="contain" accessibilityLabel="Justificatif"/><Bouton label="Retirer le justificatif" variante="secondaire" onPress={()=>setJustificatif(null)}/></>}</>}
      <Bouton label={init ? 'Enregistrer' : 'Ajouter'} onPress={valider} />
    </Modale>
  );
}
