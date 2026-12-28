import { useRouter } from 'expo-router';
import { fenetreAnnee } from '../lib/calc';
import { addMonths } from '../lib/format';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat } from '../lib/store';
import { useTheme } from '../lib/ui';
import { euro, num, aujourdhui, iso, addDays, fmtDate, parseISO } from '../lib/format';
import {
  parCategorie, parSource, serieMensuelle, evolutionSolde, serieEpargne, depensesParJour,
  moyennePeriodes, plusGrosseDepense, fenetreMois, fenetreMoisPrecedent, depensesMois, revenusMois, previsions,
  joursRestants, soldesTotaux, estRecu,
} from '../lib/calc';
import type { Fenetre } from '../lib/calc';
import { Carte, TitreSection, Chip, Vide } from '../lib/components';
import { Courbes, Barres, Anneau, Legende, court } from '../lib/graphiques';

type Periode = 'mois' | 'trimestre' | 'annee';

export default function StatistiquesEcran() {
  const e = useEtat();
  const router=useRouter();
  const c = useTheme();
  const [periode, setPeriode] = useState<Periode>('mois');
  const [dateRef, setDateRef] = useState(aujourdhui());
  const [compteFiltre, setCompteFiltre] = useState<string | null>(null);
  const [catFiltre, setCatFiltre] = useState<string | null>(null);

  const f: Fenetre = useMemo(() => {
    const d = parseISO(dateRef);
    if (periode === 'mois') return fenetreMois(dateRef,e.reglages.debutMois);
    if (periode === 'trimestre') {
      const trimDebut = Math.floor(d.getMonth() / 3) * 3;
      return { debut: iso(new Date(d.getFullYear(), trimDebut, 1)), fin: iso(new Date(d.getFullYear(), trimDebut + 3, 0)) };
    }
    return fenetreAnnee(dateRef,e.reglages.debutMois);
  }, [periode, dateRef,e.reglages.debutMois]);

  const fPrec: Fenetre = useMemo(() => {
    const jours = Math.max(1, (parseISO(f.fin).getTime() - parseISO(f.debut).getTime()) / 86400000 + 1);
    const fin = iso(addDays(parseISO(f.debut), -1));
    const debut = iso(addDays(parseISO(fin), -(jours - 1)));
    return { debut, fin };
  }, [f]);

  const fAnPrec: Fenetre = useMemo(() => {
    const d1 = parseISO(f.debut), d2 = parseISO(f.fin);
    return { debut: iso(new Date(d1.getFullYear() - 1, d1.getMonth(), d1.getDate())), fin: iso(new Date(d2.getFullYear() - 1, d2.getMonth(), d2.getDate())) };
  }, [f]);

  const d = useMemo(() => {
    if (!e) return null;
    const filtre = (t: any) =>
      (!compteFiltre || t.compteId === compteFiltre) && (!catFiltre || t.categorieId === catFiltre);
    const dans = (t: any, fen: Fenetre) => t.date >= fen.debut && t.date <= fen.fin;

    let dep = 0, depP = 0, depAP = 0, rev = 0;
    for (const t of e.transactions) {
      if (!filtre(t)) continue;
      if (t.type === 'depense' && estRecu(t)) {
        if (dans(t, f)) dep += t.montant;
        if (dans(t, fPrec)) depP += t.montant;
        if (dans(t, fAnPrec)) depAP += t.montant;
      }
      if (t.type === 'revenu' && estRecu(t) && dans(t, f)) rev += t.montant;
    }

    const scope={...e,transactions:e.transactions.filter(filtre),mouvements:e.mouvements.filter(m=>!compteFiltre||m.compteId===compteFiltre),comptes:e.comptes.filter(c=>!compteFiltre||c.id===compteFiltre)};
    const cats = parCategorie(scope, f);
    const srcs = parSource(scope, f);
    const serie = serieMensuelle(scope, 12);
    const solde = evolutionSolde(scope, 12);
    const epargneS = serieEpargne(scope, 12);
    const parJour = depensesParJour(scope, f);
    const moy = moyennePeriodes(scope, f);
    const grosse = plusGrosseDepense(scope, f);
    const nbJours = Math.max(1, joursRestants(f.debut, f.fin) + 1);
    const prev = previsions(e);

    return { dep, depP, depAP, rev, cats, srcs, serie, solde, epargneS, parJour, moy, grosse, nbJours, prev, f };
  }, [e, f, fPrec, fAnPrec, compteFiltre, catFiltre]);

  if (!e || !d) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const decaler = (n: number) => {
    const dt = parseISO(dateRef);
    if (periode === 'mois') setDateRef(iso(addMonths(dt,n)));
    else if (periode === 'trimestre') setDateRef(iso(new Date(dt.getFullYear(), dt.getMonth() + 3 * n, 1)));
    else setDateRef(iso(new Date(dt.getFullYear() + n, dt.getMonth(), 1)));
  };

  const etiquettes = d.serie.map((m: { cle: string }, i: number) => (i % 2 === 0 ? ['J', 'F', 'M', 'A', 'M', 'J', 'A', 'S', 'O', 'N', 'D', 'J'][Number(m.cle.slice(5, 7)) - 1] ?? '' : ''));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={{flexDirection:"row",gap:12,alignItems:"center"}}><TouchableOpacity accessibilityLabel="Retour" onPress={()=>router.canGoBack()?router.back():router.replace("/")}><Lucide.ChevronLeft color={c.texte}/></TouchableOpacity><Text style={{ color: c.texte, fontSize: 22, fontWeight: '800' }}>Statistiques</Text></View>

      <View style={st.chips}>
        <Chip label="Mois" actif={periode === 'mois'} onPress={() => setPeriode('mois')} />
        <Chip label="Trimestre" actif={periode === 'trimestre'} onPress={() => setPeriode('trimestre')} />
        <Chip label="Année" actif={periode === 'annee'} onPress={() => setPeriode('annee')} />
      </View>
      <View style={st.nav}>
        <TouchableOpacity onPress={() => decaler(-1)} hitSlop={8}><Lucide.ChevronLeft size={20} color={c.texte} /></TouchableOpacity>
        <Text style={{ color: c.texte, fontWeight: '700' }}>{periode === 'mois' ? f.debut.slice(0, 7) : periode === 'trimestre' ? `T${Math.floor(parseISO(f.debut).getMonth() / 3) + 1} ${parseISO(f.debut).getFullYear()}` : String(parseISO(f.debut).getFullYear())}</Text>
        <TouchableOpacity onPress={() => decaler(1)} hitSlop={8}><Lucide.ChevronRight size={20} color={c.texte} /></TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 10 }}>
        <Chip label="Tous comptes" actif={!compteFiltre} onPress={() => setCompteFiltre(null)} />
        {e.comptes.map((cpt) => (
          <Chip key={cpt.id} label={cpt.nom} actif={compteFiltre === cpt.id} onPress={() => setCompteFiltre(cpt.id)} couleur={cpt.couleur} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 12 }}>
        <Chip label="Toutes catégories" actif={!catFiltre} onPress={() => setCatFiltre(null)} />
        {e.categories.filter((x) => x.type === 'depense').slice(0, 10).map((cat) => (
          <Chip key={cat.id} label={cat.nom} actif={catFiltre === cat.id} onPress={() => setCatFiltre(cat.id)} couleur={cat.couleur} />
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Dépenses de la période</Text>
          <Text style={{ color: c.depense, fontSize: 19, fontWeight: '800' }}>{euro(d.dep, e.reglages.devise)}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Revenus reçus</Text>
          <Text style={{ color: c.revenu, fontSize: 19, fontWeight: '800' }}>{euro(d.rev, e.reglages.devise)}</Text>
        </Carte>
      </View>

      <Carte>
        <TitreSection texte="Comparaison" />
        {[
          ['vs période précédente', d.depP],
          ['vs même période N-1', d.depAP],
        ].map(([label, val]) => {
          const diff = d.dep - (val as number);
          const pct = (val as number) > 0 ? (diff / (val as number)) * 100 : 0;
          return (
            <View key={label as string} style={st.ligne}>
              <Text style={{ color: c.texteSecond, fontSize: 13 }}>{label}</Text>
              <Text style={{ color: diff > 0 ? c.danger : c.ok, fontWeight: '700', fontSize: 13 }}>
                {diff > 0 ? '+' : ''}{euro(diff, e.reglages.devise)} ({pct > 0 ? '+' : ''}{num(pct)} %)
              </Text>
            </View>
          );
        })}
        {d.grosse && (
          <View style={st.ligne}>
            <Text style={{ color: c.texteSecond, fontSize: 13 }}>Plus grosse dépense</Text>
            <Text style={{ color: c.texte, fontWeight: '700', fontSize: 13 }}>{euro(d.grosse.montant, e.reglages.devise)} <Text style={{ color: c.texteSecond, fontWeight: '400' }}>· {e.categories.find((x) => x.id === d.grosse!.categorieId)?.nom} · {fmtDate(d.grosse.date)}</Text></Text>
          </View>
        )}
        <View style={st.ligne}>
          <Text style={{ color: c.texteSecond, fontSize: 13 }}>Moyennes (jour / semaine / mois)</Text>
          <Text style={{ color: c.texte, fontWeight: '700', fontSize: 13 }}>
            {euro(d.moy.jour, e.reglages.devise)} · {euro(d.moy.semaine, e.reglages.devise)} · {euro(d.moy.mois, e.reglages.devise)}
          </Text>
        </View>
      </Carte>

      <Carte>
        <TitreSection texte="Revenus / dépenses / épargne par mois" />
        <Barres
          etiquettes={d.serie.map((m, i) => (i % 2 === 0 ? m.cle.slice(5, 7) : ''))}
          couleurs={[c.revenu, c.depense, c.epargne]}
          groupes={[
            { nom: 'Revenus', valeurs: d.serie.map((m) => m.revenus) },
            { nom: 'Dépenses', valeurs: d.serie.map((m) => m.depenses) },
            { nom: 'Épargne', valeurs: d.serie.map((m) => m.epargne) },
          ]}
        />
      </Carte>

      <Carte>
        <TitreSection texte="Évolution revenus / dépenses (12 mois)" />
        <Courbes
          series={[
            { nom: 'Revenus', couleur: c.revenu, valeurs: d.serie.map((m) => m.revenus) },
            { nom: 'Dépenses', couleur: c.depense, valeurs: d.serie.map((m) => m.depenses) },
          ]}
          etiquettes={d.serie.map((m, i) => (i % 2 === 0 ? m.cle.slice(5, 7) : ''))}
        />
      </Carte>

      {d.cats.length > 0 && (
        <Carte>
          <TitreSection texte="Répartition des dépenses" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Anneau parts={d.cats.map((x) => ({ nom: x.nom, valeur: x.montant, couleur: x.couleur }))} centre={court(d.dep)} />
            <Legende parts={d.cats.map((x) => ({ nom: x.nom, valeur: x.montant, couleur: x.couleur }))} />
          </View>
        </Carte>
      )}
      {d.srcs.length > 0 && (
        <Carte>
          <TitreSection texte="Répartition des revenus par source" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Anneau parts={d.srcs.map((x, i) => ({ nom: x.nom, valeur: x.montant, couleur: [c.revenu, c.epargne, c.alerte, c.primaire, '#8A4F2D'][i % 5] }))} centre={court(d.rev)} />
            <Legende parts={d.srcs.map((x, i) => ({ nom: x.nom, valeur: x.montant, couleur: [c.revenu, c.epargne, c.alerte, c.primaire, '#8A4F2D'][i % 5] }))} />
          </View>
        </Carte>
      )}

      <Carte>
        <TitreSection texte="Évolution du solde total" />
        <Courbes series={[{ nom: 'Solde', couleur: c.primaire, valeurs: d.solde.map((s) => s.solde) }]} etiquettes={d.solde.map((s, i) => (i % 2 === 0 ? s.cle.slice(5, 7) : ''))} />
      </Carte>

      <Carte>
        <TitreSection texte="Évolution de l'épargne" />
        <Courbes series={[{ nom: 'Épargne cumulée', couleur: c.epargne, valeurs: d.epargneS.map((s) => s.cumul) }]} etiquettes={d.epargneS.map((s, i) => (i % 2 === 0 ? s.cle.slice(5, 7) : ''))} />
      </Carte>

      {d.cats.length > 0 && (
        <Carte>
          <TitreSection texte="Top 5 des catégories" />
          {d.cats.slice(0, 5).map((x, i) => (
            <View key={x.nom} style={st.ligne}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: c.texteSecond, fontWeight: '800', width: 18 }}>{i + 1}.</Text>
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: x.couleur }} />
                <Text style={{ color: c.texte, fontSize: 13 }}>{x.nom}</Text>
              </View>
              <Text style={{ color: c.texte, fontWeight: '700', fontSize: 13 }}>{euro(x.montant, e.reglages.devise)}</Text>
            </View>
          ))}
        </Carte>
      )}

      <Carte>
        <TitreSection texte="Calendrier des dépenses" />
        <View style={st.calGrille}>
          {Array.from({ length: d.nbJours }, (_, i) => {
            const jour = iso(addDays(parseISO(d.f.debut), i));
            const v = d.parJour.get(jour) ?? 0;
            const maxV = Math.max(1, ...[...d.parJour.values()]);
            const intens = v === 0 ? 0 : 0.25 + (v / maxV) * 0.75;
            return (
              <View key={jour} style={[st.calCase, { backgroundColor: v > 0 ? c.depense + Math.round(intens * 200).toString(16).padStart(2, '0') : c.entree }]}>
                <Text style={{ fontSize: 9, color: v > 0 && intens > 0.5 ? '#fff' : c.texteSecond }}>{parseISO(jour).getDate()}</Text>
              </View>
            );
          })}
        </View>
      </Carte>

      <Carte>
        <TitreSection texte="Prévisions fin de mois" />
        <View style={st.ligne}>
          <Text style={{ color: c.texteSecond, fontSize: 13 }}>Rythme actuel</Text>
          <Text style={{ color: c.texte, fontWeight: '700' }}>{euro(d.prev.rythme, e.reglages.devise)} / jour</Text>
        </View>
        <View style={st.ligne}>
          <Text style={{ color: c.texteSecond, fontSize: 13 }}>Dépenses projetées</Text>
          <Text style={{ color: c.depense, fontWeight: '700' }}>{euro(d.prev.depPrevues, e.reglages.devise)}</Text>
        </View>
        <View style={st.ligne}>
          <Text style={{ color: c.texteSecond, fontSize: 13 }}>Solde projeté en fin de mois</Text>
          <Text style={{ color: d.prev.soldeFinMois >= 0 ? c.ok : c.danger, fontWeight: '700' }}>{euro(d.prev.soldeFinMois, e.reglages.devise)}</Text>
        </View>
      </Carte>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 10 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginVertical: 8 },
  ligne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(128,128,128,0.25)', gap: 8 },
  calGrille: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  calCase: { width: '12.6%', aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
