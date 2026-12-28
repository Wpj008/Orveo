import { confirmer } from '../../lib/platform';
import { addMonths } from '../../lib/format';
import { resolveIcon } from '../../lib/icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, TextInput, Modal, Pressable, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from '../../lib/store';
import { useTheme } from '../../lib/ui';
import { euro, fmtDate, aujourdhui, parseMontant, iso, parseISO, addDays } from '../../lib/format';
import { fenetreMois, fenetreSemaine, fenetreAnnee, depenses as toutesDepenses, revenus as tousRevenus, transfers as tousTransferts, estRecu } from '../../lib/calc';
import { Carte, TitreSection, Bouton, Modale, Champ, SelectChamp, Chip, Vide, SelecteurCategorie } from '../../lib/components';
import { FormulaireTransaction } from '../../lib/formulaire';
import { MOYENS_PAIEMENT } from '../../lib/types';
import type { Transaction } from '../../lib/types';

const icone = (n: string, s: number, c: string) => {
  const I = resolveIcon(n);
  return <I size={s} color={c} />;
};

const iconeCat = (e: any, t: Transaction, coul: string) => {
  const cat = e.categories.find((x: any) => x.id === t.categorieId);
  return icone(cat?.icone ?? 'circle-ellipsis', 16, cat?.couleur ?? coul);
};

type Periode = 'jour' | 'semaine' | 'mois' | 'annee';

export default function TransactionsEcran() {
  const e = useEtat();
  const c = useTheme();
  const { maj } = useStore();
  const [periode, setPeriode] = useState<Periode>('mois');
  const [dateRef, setDateRef] = useState(aujourdhui());
  const [filtreType, setFiltreType] = useState<'tout' | 'depense' | 'revenu' | 'transfert'>('tout');
  const [filtreCompte,setFiltreCompte]=useState('');
  const [filtres,setFiltres]=useState(false);
  const [croissant,setCroissant]=useState(false);
  const [limite,setLimite]=useState(50);
  const [filtreCat, setFiltreCat] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [form, setForm] = useState<null | { type: 'depense' | 'revenu' | 'transfert'; init: Transaction | null }>(null);
  const [detail, setDetail] = useState<Transaction | null>(null);

  const fenetre = useMemo(() => {
    if (periode === 'jour') return { debut: dateRef, fin: dateRef };
    if (periode === 'semaine') return fenetreSemaine(dateRef);
    if (periode === 'annee') return fenetreAnnee(dateRef, e.reglages.debutMois);
    return fenetreMois(dateRef, e.reglages.debutMois);
  }, [periode, dateRef, e.reglages.debutMois]);

  const liste = useMemo(() => {
    let l = e.transactions.filter((t) => t.date >= fenetre.debut && t.date <= fenetre.fin);
    if (filtreType !== 'tout') l = l.filter((t) => t.type === filtreType);
    if(filtreCompte) l=l.filter(t=>t.compteId===filtreCompte||t.compteDestId===filtreCompte);
    if (filtreCat) l = l.filter((t) => t.categorieId === filtreCat);
    if (recherche) {
      const q = recherche.toLowerCase();
      l = l.filter((t) =>
        (t.note ?? '').toLowerCase().includes(q) ||
        (t.source ?? '').toLowerCase().includes(q) ||
        (t.lieu ?? '').toLowerCase().includes(q) ||
        (e.categories.find((x) => x.id === t.categorieId)?.nom ?? '').toLowerCase().includes(q)
      );
    }
    return l.sort((a, b) => (croissant?1:-1)*(a.date.localeCompare(b.date)||a.createdAt.localeCompare(b.createdAt)));
  }, [e.transactions, fenetre, filtreType, filtreCat, recherche, filtreCompte, croissant]);

  const totaux = useMemo(() => {
    let dep = 0, rev = 0;
    for (const t of liste) {
      if (t.type === 'depense' && estRecu(t)) dep += t.montant;
      if (t.type === 'revenu' && estRecu(t)) rev += t.montant;
    }
    const jours = Math.max(1, (parseISO(fenetre.fin).getTime() - parseISO(fenetre.debut).getTime()) / 86400000 + 1);
    return { dep, rev, moyenneJour: dep / jours };
  }, [liste, fenetre]);

  const decaler = (n: number) => {
    const d = parseISO(dateRef);
    if (periode === 'jour') setDateRef(iso(addDays(d, n)));
    else if (periode === 'semaine') setDateRef(iso(addDays(d, 7 * n)));
    else if (periode === 'annee') setDateRef(iso(new Date(d.getFullYear() + n, d.getMonth(), d.getDate())));
    else setDateRef(iso(addMonths(d,n)));
  };

  const supprimer = (t: Transaction) => {
    maj((b) => ({ ...b, transactions: b.transactions.filter((x) => x.id !== t.id), occurrencesIgnorees:[...(b.occurrencesIgnorees??[]),t.id] }));
    setDetail(null);
  };

  const marquerRecu = (t: Transaction) => {
    maj((b) => ({ ...b, transactions: b.transactions.map((x) => (x.id === t.id ? { ...x, recu: true, date: aujourdhui() } : x)) }));
    setDetail(null);
  };

  const labelPeriode = periode === 'jour' ? fmtDate(dateRef)
    : periode === 'semaine' ? `Sem. du ${fmtDate(fenetre.debut)}`
    : periode === 'annee' ? String(parseISO(dateRef).getFullYear())
    : fenetreMois(dateRef, e.reglages.debutMois).debut.slice(0, 7).replace('-', ' / ');

  if (!e) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: c.fond, width:'100%',maxWidth:1050,alignSelf:'center' }}>
      {/* Filtres période */}
      <View style={[st.entete, { backgroundColor: c.carte, borderColor: c.bordure }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {(['jour', 'semaine', 'mois', 'annee'] as Periode[]).map((p) => (
            <Chip key={p} label={p === 'jour' ? 'Jour' : p === 'semaine' ? 'Semaine' : p === 'mois' ? 'Mois' : 'Année'} actif={periode === p} onPress={() => setPeriode(p)} />
          ))}
        </ScrollView>
        <View style={st.navPeriode}>
          <TouchableOpacity onPress={() => decaler(-1)} hitSlop={8}><Lucide.ChevronLeft size={20} color={c.texte} /></TouchableOpacity>
          <Text style={{ color: c.texte, fontWeight: '700', fontSize: 14 }}>{labelPeriode}</Text>
          <TouchableOpacity onPress={() => decaler(1)} hitSlop={8}><Lucide.ChevronRight size={20} color={c.texte} /></TouchableOpacity>
        </View>
        <View style={[st.recherche, { backgroundColor: c.entree, borderColor: c.bordure }]}>
          <Lucide.Search size={15} color={c.texteSecond} />
          <TextInput
            style={{ flex: 1, color: c.texte, fontSize: 13, paddingVertical: 0 }}
            placeholder="Rechercher (note, lieu, catégorie…)"
            placeholderTextColor={c.texteSecond}
            value={recherche}
            onChangeText={setRecherche}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 2 }}>
          <Chip label="Tout" actif={filtreType === 'tout'} onPress={() => setFiltreType('tout')} />
          <Chip label="Dépenses" actif={filtreType === 'depense'} onPress={() => setFiltreType('depense')} couleur={c.depense} />
          <Chip label="Revenus" actif={filtreType === 'revenu'} onPress={() => setFiltreType('revenu')} couleur={c.revenu} />
          <Chip label="Transferts" actif={filtreType === 'transfert'} onPress={() => setFiltreType('transfert')} couleur={c.epargne} />
          <Chip label={filtreCat ? e.categories.find((x) => x.id === filtreCat)?.nom ?? 'Catégorie' : 'Catégorie'} actif={!!filtreCat} onPress={() => setFiltres(true)} />
        </ScrollView>
      </View>

      {/* Totaux */}
      <View style={st.totaux}>
        <Text style={{ color: c.texte, fontSize: 13 }}>
          <Text style={{ color: c.revenu, fontWeight: '700' }}>+{euro(totaux.rev, e.reglages.devise)}</Text>
          {'   '}
          <Text style={{ color: c.depense, fontWeight: '700' }}>−{euro(totaux.dep, e.reglages.devise)}</Text>
        </Text>
        <Text style={{ color: c.texteSecond, fontSize: 12 }}>≈ {euro(totaux.moyenneJour, e.reglages.devise)} / jour</Text>
      </View>

      <ScrollView contentContainerStyle={st.liste} keyboardShouldPersistTaps="handled">
        {liste.length === 0 ? (
          <Vide icone="receipt-text" titre="Aucune transaction" texte="Ajoutez une dépense ou un revenu avec le bouton +." />
        ) : (
          liste.slice(0,limite).map((t) => {
            const compte = e.comptes.find((x) => x.id === t.compteId);
            return (
              <TouchableOpacity key={t.id} onPress={() => setDetail(t)}>
                <Carte style={st.carteTx}>
                  <View style={st.txGauche}>
                    {t.type === 'transfert'
                      ? icone('arrow-left-right', 16, c.epargne)
                      : iconeCat(e, t, c.primaire)}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.texte, fontWeight: '600', fontSize: 14 }} numberOfLines={1}>
                        {t.type === 'transfert'
                          ? `${compte?.nom ?? '?'} → ${e.comptes.find((x) => x.id === t.compteDestId)?.nom ?? '?'}`
                          : t.type === 'revenu' ? (t.source ?? 'Revenu') : (e.categories.find((x) => x.id === t.categorieId)?.nom ?? 'Dépense')}
                      </Text>
                      <Text style={{ color: c.texteSecond, fontSize: 12 }} numberOfLines={1}>
                        {fmtDate(t.date)} · {compte?.nom}{t.recu === false ? ' · prévu' : ''}{t.note ? ` · ${t.note}` : ''}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: t.type === 'depense' ? c.depense : t.type === 'revenu' ? c.revenu : c.epargne, fontWeight: '800', fontSize: 14 }}>
                    {t.type === 'depense' ? '−' : t.type === 'revenu' ? '+' : '⇄'}{euro(t.montant, e.reglages.devise)}
                  </Text>
                </Carte>
              </TouchableOpacity>
            );
          })
        )}
        {liste.length>limite && <Bouton label="Afficher plus" onPress={()=>setLimite(v=>v+50)}/>}
      </ScrollView>

      <Modale visible={filtres} fermer={()=>setFiltres(false)} titre="Filtres">
        <SelectChamp label="Compte" value={filtreCompte} options={[{valeur:'',label:'Tous'},...e.comptes.map(c=>({valeur:c.id,label:c.nom}))]} onChange={setFiltreCompte}/>
        <SelectChamp label="Catégorie" value={filtreCat??''} options={[{valeur:'',label:'Toutes'},...e.categories.map(c=>({valeur:c.id,label:c.nom}))]} onChange={v=>setFiltreCat(v||null)}/>
        <Bouton label={croissant?'Tri : ancien au récent':'Tri : récent à ancien'} variante="secondaire" onPress={()=>setCroissant(v=>!v)}/>
        <Bouton label="Appliquer" onPress={()=>{setLimite(50);setFiltres(false);}}/>
      </Modale>
      {/* Détail transaction */}
      <Modale visible={!!detail} fermer={() => setDetail(null)} titre="Détail">
        {detail && (
          <View>
            <Text style={{ color: c.texte, fontSize: 26, fontWeight: '800', textAlign: 'center', marginBottom: 4 }}>
              {detail.type === 'depense' ? '−' : detail.type === 'revenu' ? '+' : ''}{euro(detail.montant, e.reglages.devise)}
            </Text>
            <Text style={{ color: c.texteSecond, textAlign: 'center', marginBottom: 16 }}>
              {detail.type === 'transfert' ? 'Transfert entre comptes' : detail.type === 'revenu' ? 'Revenu' : 'Dépense'} · {fmtDate(detail.date)}
            </Text>
            {[
              detail.type !== 'transfert' && ['Catégorie', e.categories.find((x) => x.id === detail.categorieId)?.nom ?? '—'],
              detail.sousCategorie && ['Sous-catégorie', detail.sousCategorie],
              ['Compte', e.comptes.find((x) => x.id === detail.compteId)?.nom ?? '—'],
              detail.compteDestId && ['Vers', e.comptes.find((x) => x.id === detail.compteDestId)?.nom ?? '—'],
              detail.moyenPaiement && ['Moyen de paiement', detail.moyenPaiement],
              detail.lieu && ['Lieu', detail.lieu],
              detail.source && ['Source', detail.source],
              detail.recu === false && ['État', 'Prévu (non reçu)'],
              detail.frequence && ['Récurrence', detail.frequence],
              detail.note && ['Note', detail.note],
            ].filter(Boolean).map((pair) => {
              const [k, v] = pair as [string, string];
              return (
                <View key={k} style={[st.detailRow, { borderBottomColor: c.bordure }]}>
                  <Text style={{ color: c.texteSecond, fontSize: 13 }}>{k}</Text>
                  <Text style={{ color: c.texte, fontSize: 13, fontWeight: '600', maxWidth: '60%', textAlign: 'right' }}>{v}</Text>
                </View>
              );
            })}
            {detail.type !== 'transfert' && detail.recu === false && (
              <Bouton label={detail.type==='revenu'?"Marquer comme reçu":"Marquer comme payé"} onPress={() => marquerRecu(detail)} />
            )}
            <Bouton label="Modifier" variante="secondaire" onPress={() => { setDetail(null); setForm({ type: detail.type, init: detail }); }} />
            <Bouton label="Supprimer" variante="danger" onPress={() => confirmer("Supprimer", "Supprimer définitivement cette transaction ?",()=>supprimer(detail))} />
          </View>
        )}
      </Modale>

      {/* Formulaire édition / création */}
      {form && (
        <FormulaireTransaction
          visible
          fermer={() => setForm(null)}
          type={form.type}
          init={form.init}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  entete: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, borderBottomWidth: 1, gap: 8 },
  navPeriode: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  recherche: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 },
  totaux: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  liste: { padding: 16, paddingTop: 4, paddingBottom: 100 },
  carteTx: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 11, marginBottom: 8 },
  txGauche: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, marginRight: 8 },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
