import { message } from './platform';
import { dateValide } from './format';
import { epargneObjectif } from './calc';
import { resolveIcon } from './icons';
import React, { useState } from 'react';
import { View, Text, Switch, StyleSheet, Platform } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from './store';
import { Carte, Champ, Bouton, Modale, Chip, SelectChamp, SelecteurCategorie, Progression, Vide } from './components';
import { uid, aujourdhui, parseMontant, fmtMois } from './format';
import { mensualite } from './calc';
import type { Frequence } from './types';

const FREQS: Array<{ valeur: Frequence; label: string }> = [
  { valeur: 'hebdomadaire', label: 'Hebdomadaire' },
  { valeur: 'mensuel', label: 'Mensuel' },
  { valeur: 'trimestriel', label: 'Trimestriel' },
  { valeur: 'annuel', label: 'Annuel' },
];

const icone = (n: string, s: number, c: string) => {
  const I = resolveIcon(n);
  return <I size={s} color={c} />;
};

/* ===================== Abonnements ===================== */

export function ModaleAbonnement({ visible, fermer, init }: { visible: boolean; fermer: () => void; init?: any | null }) {
  const e = useEtat();
  const { maj } = useStore();
  const [nom, setNom] = useState(init?.nom ?? '');
  const [montant, setMontant] = useState(init ? String(init.montant) : '');
  const [categorieId, setCategorieId] = useState<string | null>(init?.categorieId ?? null);
  const [compteId, setCompteId] = useState(init?.compteId ?? e.comptes[0]?.id ?? '');
  const [frequence, setFrequence] = useState<Frequence>(init?.frequence ?? 'mensuel');
  const [prochaineEcheance, setProchaineEcheance] = useState(init?.prochaineEcheance ?? aujourdhui());
  const [joursRappel, setJoursRappel] = useState(init ? String(init.joursRappel) : '3');
  const [renouvellement,setRenouvellement]=useState(init?.dateRenouvellement??'');
  const [finEssai, setFinEssai] = useState(init?.finEssai ?? '');
  const [note, setNote] = useState(init?.note ?? '');

  const valider = () => {
    const m = parseMontant(montant);
    if (!nom.trim() || m <= 0 || !dateValide(prochaineEcheance) || (renouvellement && !dateValide(renouvellement)) || (finEssai && !dateValide(finEssai)) || !categorieId || !e.comptes.some(c=>c.id===compteId&&!c.archive)) return message('Saisie invalide','Nom, montant, catégorie, compte et date valide requis.');
    maj((b) => {
      const abo = {
        id: init?.id ?? uid(),
        nom, montant: m, categorieId, compteId, frequence,
        prochaineEcheance, jourAncre: init?.prochaineEcheance===prochaineEcheance ? init?.jourAncre : Number(prochaineEcheance.slice(8,10)), joursRappel: parseInt(joursRappel, 10) || 0,
        actif: init?.actif ?? true,
        finEssai: finEssai || null,
        dateRenouvellement: renouvellement || null,
        note: note || null,
      };
      const autres = init ? b.abonnements.filter((x) => x.id !== init.id) : b.abonnements;
      return { ...b, abonnements: [...autres, abo] };
    });
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre={init ? 'Modifier l’abonnement' : 'Nouvel abonnement'}>
      <Champ label="Nom" value={nom} onChange={setNom} placeholder="ex. Loyer, Netflix…" autoFocus />
      <Champ label="Montant (€)" value={montant} onChange={setMontant} keyboardType="decimal" placeholder="0,00" />
      <SelecteurCategorie categories={e.categories} valeurId={categorieId} onChange={setCategorieId} type="depense" />
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Compte de prélèvement</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {e.comptes.filter(c=>!c.archive).map((cpt) => (
            <Chip key={cpt.id} label={cpt.nom} actif={compteId === cpt.id} onPress={() => setCompteId(cpt.id)} couleur={cpt.couleur} />
          ))}
        </View>
      </View>
      <SelectChamp label="Fréquence" value={frequence} options={FREQS} onChange={setFrequence} />
      <Champ label="Prochaine échéance (AAAA-MM-JJ)" value={prochaineEcheance} onChange={setProchaineEcheance} />
      <Champ label="Rappel (jours avant)" value={joursRappel} onChange={setJoursRappel} keyboardType="numeric" />
      <Champ label="Renouvellement (AAAA-MM-JJ, facultatif)" value={renouvellement} onChange={setRenouvellement}/>
      <Champ label="Fin d’essai gratuit (AAAA-MM-JJ, facultatif)" value={finEssai} onChange={setFinEssai} />
      <Champ label="Note (facultatif)" value={note} onChange={setNote} />
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Objectifs ===================== */

export function ModaleObjectif({ visible, fermer, init }: { visible: boolean; fermer: () => void; init?: any | null }) {
  const { maj } = useStore();
  const [nom, setNom] = useState(init?.nom ?? '');
  const [cible, setCible] = useState(init ? String(init.montantCible) : '');
  const [limite, setLimite] = useState(init?.dateLimite ?? '');
  const [note, setNote] = useState(init?.note ?? '');

  const valider = () => {
    const m = parseMontant(cible);
    if (!nom.trim() || m <= 0 || (limite && !dateValide(limite))) return message('Saisie invalide','Nom, montant positif et date valide requis.');
    maj((b) => {
      const obj = { id: init?.id ?? uid(), nom, montantCible: m, dateLimite: limite || null, couleur: init?.couleur ?? '#1F6F54', note: note || null };
      const autres = init ? b.objectifs.filter((x) => x.id !== init.id) : b.objectifs;
      return { ...b, objectifs: [...autres, obj] };
    });
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre={init ? 'Modifier l’objectif' : 'Nouvel objectif'}>
      <Champ label="Nom" value={nom} onChange={setNom} placeholder="ex. Fonds d’urgence, voyage…" autoFocus />
      <Champ label="Montant cible (€)" value={cible} onChange={setCible} keyboardType="decimal" placeholder="0,00" />
      <Champ label="Date limite (AAAA-MM-JJ, facultatif)" value={limite} onChange={setLimite} />
      <Champ label="Note (facultatif)" value={note} onChange={setNote} />
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Versement d'épargne ===================== */

export function ModaleVersement({ visible, fermer, objectifId }: { visible: boolean; fermer: () => void; objectifId: string }) {
  const e = useEtat();
  const { maj } = useStore();
  const [montant, setMontant] = useState('');
  const [type, setType] = useState<'versement' | 'retrait'>('versement');
  const [date, setDate] = useState(aujourdhui());
  const [compteId, setCompteId] = useState(e.comptes[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [recurrente,setRecurrente]=useState(false);
  const [freq,setFreq]=useState<Frequence>('mensuel');

  const valider = () => {
    const m = parseMontant(montant);
    if (m <= 0 || !dateValide(date) || date > aujourdhui() || !e.objectifs.some(o=>o.id===objectifId) || !e.comptes.some(c=>c.id===compteId&&!c.archive) || (type==='retrait' && m>epargneObjectif(e,objectifId))) return message('Saisie invalide','Vérifiez le montant, la date, le compte et l’objectif.');
    maj((b) => ({
      ...b,
      mouvements: [...b.mouvements, { id: uid(), objectifId, type, montant: m, date, compteId, recurrente, frequence: recurrente?freq:null, note: note || null }],
    }));
    setMontant('');
    setNote('');
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre="Mouvement d’épargne">
      <SelectChamp
        label="Type"
        value={type}
        options={[{ valeur: 'versement', label: 'Versement' }, { valeur: 'retrait', label: 'Retrait' }]}
        onChange={(v) => setType(v)}
      />
      <Text style={{marginBottom:10}}>Affectation à un objectif, sans modifier le solde bancaire. Si vous avez déjà transféré vers l’épargne, sélectionnez ce compte.</Text>
      <Champ label="Montant (€)" value={montant} onChange={setMontant} keyboardType="decimal" autoFocus placeholder="0,00" />
      <Champ label="Date (AAAA-MM-JJ)" value={date} onChange={setDate} />
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Compte associé</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {e.comptes.filter(c=>!c.archive).map((cpt) => (
            <Chip key={cpt.id} label={cpt.nom} actif={compteId === cpt.id} onPress={() => setCompteId(cpt.id)} couleur={cpt.couleur} />
          ))}
        </View>
      </View>
      <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:12}}><Text>Récurrence (rappel à confirmer)</Text><Switch value={recurrente} onValueChange={setRecurrente}/></View>{recurrente&&<SelectChamp label="Fréquence" options={FREQS} value={freq} onChange={setFreq}/>}
      <Champ label="Note (facultatif)" value={note} onChange={setNote} />
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Dettes ===================== */

export function ModaleDette({ visible, fermer, init }: { visible: boolean; fermer: () => void; init?: any | null }) {
  const { maj } = useStore();
  const [sens, setSens] = useState<'prete' | 'emprunte'>(init?.sens ?? 'prete');
  const [personne, setPersonne] = useState(init?.personne ?? '');
  const [montant, setMontant] = useState(init ? String(init.montantTotal) : '');
  const [date, setDate] = useState(init?.date ?? aujourdhui());
  const [echeance, setEcheance] = useState(init?.echeance ?? '');
  const [note, setNote] = useState(init?.note ?? '');

  const valider = () => {
    const m = parseMontant(montant);
    if (!personne.trim() || m <= 0 || !dateValide(date) || (echeance && !dateValide(echeance))) return message('Saisie invalide','Personne, montant et dates valides requis.');
    maj((b) => {
      const d = { id: init?.id ?? uid(), sens, personne, montantTotal: m, date, echeance: echeance || null, note: note || null };
      const autres = init ? b.dettes.filter((x) => x.id !== init.id) : b.dettes;
      return { ...b, dettes: [...autres, d] };
    });
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre={init ? 'Modifier la dette' : 'Nouvelle dette'}>
      <SelectChamp
        label="Sens"
        value={sens}
        options={[{ valeur: 'prete', label: 'Argent prêté' }, { valeur: 'emprunte', label: 'Argent emprunté' }]}
        onChange={(v) => setSens(v)}
      />
      <Champ label="Personne ou organisme" value={personne} onChange={setPersonne} placeholder="ex. Alex, banque…" autoFocus />
      <Champ label="Montant total (€)" value={montant} onChange={setMontant} keyboardType="decimal" placeholder="0,00" />
      <Champ label="Date (AAAA-MM-JJ)" value={date} onChange={setDate} />
      <Champ label="Échéance de remboursement (AAAA-MM-JJ, facultatif)" value={echeance} onChange={setEcheance} />
      <Champ label="Note (facultatif)" value={note} onChange={setNote} />
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Comptes ===================== */

export function ModaleCompte({ visible, fermer, init }: { visible: boolean; fermer: () => void; init?: any | null }) {
  const { maj } = useStore();
  const [nom, setNom] = useState(init?.nom ?? '');
  const [type, setType] = useState<any>(init?.type ?? 'courant');
  const [solde, setSolde] = useState(init ? String(init.soldeInitial) : '0');
  const [iconeNom, setIconeNom] = useState(init?.icone ?? 'landmark');
  const [couleur, setCouleur] = useState(init?.couleur ?? '#1F6F54');

  const ICONES = ['landmark', 'banknote', 'piggy-bank', 'credit-card', 'wallet'];
  const COULEURS = ['#1F6F54', '#2B6CB0', '#B97A1F', '#C0463B', '#5B3E96'];

  const valider = () => {
    if (!nom.trim()) return message("Nom requis","Saisissez un nom.");
    maj((b) => {
      const cpt = { id: init?.id ?? uid(), nom, type, couleur, icone: iconeNom, soldeInitial: parseMontant(solde), ordre: init?.ordre ?? b.comptes.length };
      const autres = init ? b.comptes.filter((x) => x.id !== init.id) : b.comptes;
      return { ...b, comptes: [...autres, cpt] };
    });
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre={init ? 'Modifier le compte' : 'Nouveau compte'}>
      <Champ label="Nom du compte" value={nom} onChange={setNom} placeholder="ex. Livret A" autoFocus />
      <SelectChamp
        label="Type"
        value={type}
        options={[
          { valeur: 'courant', label: 'Compte courant' },
          { valeur: 'espèces', label: 'Espèces' },
          { valeur: 'épargne', label: 'Épargne' },
          { valeur: 'carte', label: 'Carte' },
          { valeur: 'autre', label: 'Autre' },
        ]}
        onChange={(v) => setType(v)}
      />
      <Champ label="Solde initial (€)" value={solde} onChange={setSolde} keyboardType="decimal" />
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Icône</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {ICONES.map((i) => (
            <Chip key={i} label="" actif={iconeNom === i} onPress={() => setIconeNom(i)} />
          ))}
        </View>
      </View>
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Couleur</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {COULEURS.map((col) => (
            <Chip key={col} label="" actif={couleur === col} onPress={() => setCouleur(col)} couleur={col} />
          ))}
        </View>
      </View>
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Catégories personnalisées ===================== */

export function ModaleCategorie({ visible, fermer }: { visible: boolean; fermer: () => void }) {
  const { maj } = useStore();
  const [nom, setNom] = useState('');
  const [type, setType] = useState<'depense' | 'revenu'>('depense');
  const [iconeNom, setIconeNom] = useState('tag');
  const [couleur, setCouleur] = useState('#1F6F54');

  const ICONES = ['tag', 'coffee', 'car', 'plane', 'book', 'music', 'shirt', 'pill', 'paw-print', 'cloud-rain'];
  const COULEURS = ['#1F6F54', '#2B6CB0', '#B97A1F', '#C0463B', '#5B3E96', '#2E7D6B', '#8A4F2D', '#7A2E4D'];

  const valider = () => {
    if (!nom.trim()) return message("Nom requis","Saisissez un nom.");
    maj((b) => ({
      ...b,
      categories: [...b.categories, { id: uid(), nom, icone: iconeNom, couleur, type, personnalisee: true }],
    }));
    setNom('');
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre="Nouvelle catégorie">
      <Champ label="Nom" value={nom} onChange={setNom} placeholder="ex. Mascotte" autoFocus />
      <SelectChamp
        label="Type"
        value={type}
        options={[{ valeur: 'depense', label: 'Dépense' }, { valeur: 'revenu', label: 'Revenu' }]}
        onChange={(v) => setType(v)}
      />
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Icône</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ICONES.map((i) => (
            <Chip key={i} label="" actif={iconeNom === i} onPress={() => setIconeNom(i)} />
          ))}
        </View>
      </View>
      <View style={{ marginBottom: 12 }}>
        <Text style={st.label}>Couleur</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {COULEURS.map((col) => (
            <Chip key={col} label="" actif={couleur === col} onPress={() => setCouleur(col)} couleur={col} />
          ))}
        </View>
      </View>
      <Bouton label="Créer" onPress={valider} />
    </Modale>
  );
}

/* ===================== Budgets ===================== */

export function ModaleBudget({ visible, fermer, init }: { visible: boolean; fermer: () => void; init?: any | null }) {
  const e = useEtat();
  const { maj } = useStore();
  const [categorieId, setCategorieId] = useState<string | null>(init?.categorieId ?? null);
  const [periode, setPeriode] = useState<any>(init?.periode ?? 'mensuel');
  const [montant, setMontant] = useState(init ? String(init.montant) : '');
  const [reporter, setReporter] = useState(init?.reporterReste ?? false);

  const valider = () => {
    const m = parseMontant(montant);
    if (m <= 0) return message("Montant invalide","Saisissez un montant positif.");
    maj((b) => {
      const bud = { id: init?.id ?? uid(), categorieId, periode, montant: m, reporterReste: reporter };
      const autres = init ? b.budgets.filter((x) => x.id !== init.id) : b.budgets;
      return { ...b, budgets: [...autres, bud] };
    });
    fermer();
  };

  return (
    <Modale visible={visible} fermer={fermer} titre={init ? 'Modifier le budget' : 'Nouveau budget'}>
      <SelecteurCategorie categories={e.categories} valeurId={categorieId} onChange={setCategorieId} type="depense" />
      <Text style={[st.aide, { color: '#67706B' }]}>Sans catégorie = budget global mensuel</Text>
      <SelectChamp
        label="Période"
        value={periode}
        options={[{ valeur: 'hebdomadaire', label: 'Hebdomadaire' }, { valeur: 'mensuel', label: 'Mensuel' }, { valeur: 'annuel', label: 'Annuel' }]}
        onChange={(v) => setPeriode(v)}
      />
      <Champ label="Montant prévu (€)" value={montant} onChange={setMontant} keyboardType="decimal" placeholder="0,00" />
      <View style={st.switchRow}>
        <Text style={{ color: '#1D2B24', fontWeight: '600' }}>Reporter le reste au mois suivant</Text>
        <Switch value={reporter} onValueChange={setReporter} />
      </View>
      <Bouton label="Enregistrer" onPress={valider} />
    </Modale>
  );
}

const st = StyleSheet.create({
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6, color: '#67706B' },
  aide: { fontSize: 11, marginTop: -8, marginBottom: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
});
