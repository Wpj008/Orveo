import { useRouter } from 'expo-router';
import { resumePeriode } from '../../lib/calc';
import { resolveIcon } from '../../lib/icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, useWindowDimensions } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat } from '../../lib/store';
import { useTheme, Palette } from '../../lib/ui';
import { euro, fmtDate, fmtMois, yyyyMm, aujourdhui, num, joursEntre } from '../../lib/format';
import {
  fenetreMois, fenetreSemaine, fenetreAnnee, depensesMois, revenusMois, calcBudgets, totalAbonnements,
  alertes, serieMensuelle, epargneObjectif, epargneTotale, soldesTotaux, revenusPrevus, prochainsAbonnements,
  previsions, estRecu, joursRestants,
} from '../../lib/calc';
import { Carte, TitreSection, Progression, Row, Vide } from '../../lib/components';
import { Courbes } from '../../lib/graphiques';
import { FormulaireTransaction } from '../../lib/formulaire';
import type { Alerte } from '../../lib/calc';

const icone = (n: string, s: number, c: string) => {
  const I = resolveIcon(n);
  return <I size={s} color={c} />;
};

const COULEURS_ALERTE: Record<Alerte['type'], string> = {
  budget: '#C0463B',
  abonnement: '#B97A1F',
  revenu: '#2B6CB0',
  objectif: '#8A4F2D',
};

export default function Accueil() {
  const e = useEtat();
  const router = useRouter();
  const {width}=useWindowDimensions();
  const wide=width>=1050;
  const c: Palette = useTheme();
  const [form, setForm] = useState<null | 'depense' | 'revenu'>(null);
  const pret = !!e;

  const d = useMemo(() => {
    if (!e) return null;
    const auj = aujourdhui();
    const fm = fenetreMois(auj, e.reglages.debutMois);
    const fs = fenetreSemaine(auj);
    const fa = fenetreAnnee(auj, e.reglages.debutMois);
    const depMois = depensesMois(e, fm);
    const revMois = revenusMois(e, fm);
    const depJour = depensesMois(e, { debut: auj, fin: auj });
    const depSem = depensesMois(e, fs);
    const depAn = depensesMois(e, fa);
    const resume = resumePeriode(e, fm);
    const epargneMois = resume.epa, tauxEpargne = resume.taux;
    const totalAbo = previsions(e).prelevements;
    const epargnePrevue=e.mouvements.filter(m=>m.prevu&&m.type==='versement'&&m.date<=fm.fin).reduce((a,m)=>a+m.montant,0);
    const restant = resume.net - totalAbo - epargnePrevue;
    const budgets = calcBudgets(e, auj);
    const budGlobal = budgets.find((b) => !b.budget.categorieId && b.budget.periode === 'mensuel');
    const serie = serieMensuelle(e, 6);
    const { total } = soldesTotaux(e);
    const prev = previsions(e);
    const al = alertes(e);
    const objs = e.objectifs.map((o) => ({ ...o, epargne: epargneObjectif(e, o.id) }));
    return { fm, depMois, revMois, depJour, depSem, depAn, epargneMois, totalAbo, tauxEpargne, restant, epargnePrevue, budgets, budGlobal, serie, total, prev, al, objs, auj };
  }, [e]);

  if (!pret || !d) return <View style={[st.chargement, { backgroundColor: c.fond }]}><ActivityIndicator color={c.primaire} /></View>;

  const moisCourant = fmtMois(yyyyMm(d.auj));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <Text style={{color:c.texte,fontSize:26,fontWeight:'800'}}>Bonjour{e.reglages.profil ? ', '+e.reglages.profil : ''}</Text>
      <Text style={{color:c.texteSecond,marginBottom:12}}>Votre situation financière · {moisCourant}</Text>
      <View style={{flexDirection:'row',gap:10,flexWrap:'wrap',marginBottom:12}}>
        <TouchableOpacity onPress={()=>router.push('/comptes')} style={{padding:12,borderWidth:1,borderColor:c.bordure,borderRadius:12,backgroundColor:c.carte}}><Text style={{color:c.texte}}>Mes comptes</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>router.push('/abonnements')} style={{padding:12,borderWidth:1,borderColor:c.bordure,borderRadius:12,backgroundColor:c.carte}}><Text style={{color:c.texte}}>Abonnements</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>router.push('/parametres')} style={{padding:12,borderWidth:1,borderColor:c.bordure,borderRadius:12,backgroundColor:c.carte}}><Text style={{color:c.texte}}>Paramètres</Text></TouchableOpacity>
      </View>
      {/* Soldes */}
      <Carte style={{ backgroundColor: c.primaire, borderColor: c.primaire }}>
        <Text style={{ color: '#EAF2EE', fontSize: 13, fontWeight: '600' }}>Solde total · tous les comptes</Text>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 2 }}>{euro(d.total, e.reglages.devise)}</Text>
        <View style={{ flexDirection: 'row', marginTop: 10, gap: 14 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#C9DBD2', fontSize: 11 }}>Dépenses {new Date().getFullYear()}</Text>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{euro(d.depAn, e.reglages.devise)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#C9DBD2', fontSize: 11 }}>Fin de mois prévue</Text>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>{euro(d.prev.soldeFinMois, e.reglages.devise)}</Text>
          </View>
        </View>
      </Carte>

      {/* Statistiques du mois */}
      <View style={{flexDirection:wide?'row':'column',gap:10}}>
      <View style={{ flexDirection: 'row', gap: 10, flex:1 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <View style={st.icRonde}><Lucide.ArrowDownLeft size={16} color={c.revenu} /></View>
          <Text style={[st.miniLabel, { color: c.texteSecond }]}>Revenus · {moisCourant.split(' ')[0]}</Text>
          <Text style={[st.miniVal, { color: c.texte }]}>{euro(d.revMois, e.reglages.devise)}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <View style={st.icRonde}><Lucide.ArrowUpRight size={16} color={c.depense} /></View>
          <Text style={[st.miniLabel, { color: c.texteSecond }]}>Dépenses · {moisCourant.split(' ')[0]}</Text>
          <Text style={[st.miniVal, { color: c.texte }]}>{euro(d.depMois, e.reglages.devise)}</Text>
        </Carte>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, flex:1 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <View style={st.icRonde}><Lucide.PiggyBank size={16} color={c.epargne} /></View>
          <Text style={[st.miniLabel, { color: c.texteSecond }]}>Épargne du mois</Text>
          <Text style={[st.miniVal, { color: c.texte }]}>{euro(d.epargneMois, e.reglages.devise)}</Text>
          <Text style={{ fontSize: 11, color: (d.tauxEpargne ?? 0) >= 0 ? c.ok : c.danger, fontWeight: '600' }}>{d.tauxEpargne === null ? "Taux non applicable" : "taux " + num(d.tauxEpargne) + " %"}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <View style={st.icRonde}><Lucide.Wallet size={16} color={c.primaire} /></View>
          <Text style={[st.miniLabel, { color: c.texteSecond }]}>Restant après tout</Text>
          <Text style={[st.miniVal, { color: d.restant >= 0 ? c.texte : c.danger }]}>{euro(d.restant, e.reglages.devise)}</Text>
          <Text style={{ fontSize: 11, color: c.texteSecond }}>Échéances non payées : {euro(d.totalAbo, e.reglages.devise)}</Text>
        </Carte>
      </View>

      </View>
      <Carte>
        <TitreSection texte="Calcul du disponible"/>
        <Text style={{color:c.texteSecond,lineHeight:21}}>Revenus reçus − dépenses payées − épargne nette − épargne prévue − échéances non payées. Épargne prévue : {euro(d.epargnePrevue,e.reglages.devise)}.</Text>
        <Text style={{color:c.texteSecond,lineHeight:21}}>Prévision (estimation) : solde actuel + {euro(d.prev.revPrevus,e.reglages.devise)} attendus − {euro(d.prev.prelevements,e.reglages.devise)} d’échéances − {euro(d.prev.estimees,e.reglages.devise)} estimés.</Text>
      </Carte>
      {/* Dépenses jour / semaine */}
      <Carte>
        <TitreSection texte="Au quotidien" />
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: c.texteSecond, fontSize: 12 }}>Aujourd’hui</Text>
            <Text style={{ color: c.depense, fontWeight: '800', fontSize: 18 }}>{euro(d.depJour, e.reglages.devise)}</Text>
          </View>
          <View style={{ width: 1, backgroundColor: c.bordure }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ color: c.texteSecond, fontSize: 12 }}>Cette semaine</Text>
            <Text style={{ color: c.depense, fontWeight: '800', fontSize: 18 }}>{euro(d.depSem, e.reglages.devise)}</Text>
          </View>
        </View>
      </Carte>

      {/* Budget global */}
      {d.budGlobal && (
        <Carte>
          <TitreSection texte="Budget mensuel global" action="Gérer" onAction={() => router.push("/budgets")} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: c.texteSecond, fontSize: 13 }}>{euro(d.budGlobal.depense, e.reglages.devise)} dépensés</Text>
            <Text style={{ color: c.texte, fontWeight: '700', fontSize: 13 }}>{Math.round(d.budGlobal.pct)} %</Text>
          </View>
          <Progression pct={d.budGlobal.pct} hauteur={10} />
          <Text style={{ color: c.texteSecond, fontSize: 12, marginTop: 6 }}>
            {euro(Math.max(0, d.budGlobal.reste), e.reglages.devise)} restants
            {d.budGlobal.resteParJour != null ? ` · ≈ ${euro(d.budGlobal.resteParJour, e.reglages.devise)} / jour` : ''}
          </Text>
        </Carte>
      )}

      {/* Alertes */}
      {d.al.length > 0 && (
        <Carte>
          <TitreSection texte="Alertes importantes" />
          {d.al.slice(0, 4).map((a) => (
            <View key={a.id} style={[st.alerte, { backgroundColor: COULEURS_ALERTE[a.type] + '14', borderColor: COULEURS_ALERTE[a.type] + '40' }]}>
              {icone(a.type === 'budget' ? 'triangle-alert' : a.type === 'abonnement' ? 'calendar-clock' : a.type === 'revenu' ? 'bell-ring' : 'target', 16, COULEURS_ALERTE[a.type])}
              <View style={{ flex: 1 }}>
                <Text style={{ color: c.texte, fontWeight: '700', fontSize: 13 }}>{a.titre}</Text>
                <Text style={{ color: c.texteSecond, fontSize: 12 }}>{a.detail}</Text>
              </View>
            </View>
          ))}
        </Carte>
      )}

      {/* Prochains revenus */}
      {revenusPrevus(e).length > 0 && (
        <Carte>
          <TitreSection texte="Prochains revenus attendus" />
          {revenusPrevus(e).slice(0, 3).map((r) => (
            <Row key={r.id} icone="clock" couleurIcone={c.epargne} titre={r.source ?? 'Revenu'} sousTitre={`Prévu le ${fmtDate(r.date)}`} montant={euro(r.montant, e.reglages.devise)} signe="+" />
          ))}
        </Carte>
      )}

      {/* Prochains prélèvements */}
      {prochainsAbonnements(e, 30).length > 0 && (
        <Carte>
          <TitreSection texte="Prochains prélèvements" />
          {prochainsAbonnements(e, 30).slice(0, 4).map(({ abo, date }) => (
            <Row key={abo.id+date} icone="calendar-clock" couleurIcone={c.alerte} titre={abo.nom} sousTitre={`${fmtDate(date)} · dans ${joursRestants(d.auj, date)} j`} montant={euro(abo.montant, e.reglages.devise)} signe="-" />
          ))}
        </Carte>
      )}

      {/* Objectifs */}
      {d.objs.length > 0 && (
        <Carte>
          <TitreSection texte="Objectifs d'épargne" action="Tout voir" onAction={() => router.push("/epargne")} />
          {d.objs.slice(0, 3).map((o) => {
            const pct = o.montantCible > 0 ? Math.min(100, (o.epargne / o.montantCible) * 100) : 0;
            return (
              <View key={o.id} style={{ marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ color: c.texte, fontWeight: '600', fontSize: 13 }}>{o.nom}</Text>
                  <Text style={{ color: c.texteSecond, fontSize: 12 }}>{euro(o.epargne, e.reglages.devise)} / {euro(o.montantCible, e.reglages.devise)}</Text>
                </View>
                <Progression pct={pct} couleurs={[o.couleur ?? c.primaire, c.alerte, c.danger]} />
              </View>
            );
          })}
        </Carte>
      )}

      {/* Mini graphique */}
      <Carte>
        <TitreSection texte="6 derniers mois" />
        <Courbes
          series={[
            { nom: 'Revenus', couleur: c.revenu, valeurs: d.serie.map((m) => m.revenus) },
            { nom: 'Dépenses', couleur: c.depense, valeurs: d.serie.map((m) => m.depenses) },
          ]}
          etiquettes={d.serie.map((m) => fmtMois(m.cle).slice(0, 4))}
        />
      </Carte>

      {/* Actions rapides */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <TouchableOpacity style={[st.actionRapide, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => setForm('depense')}>
          {icone('arrow-up-right', 18, c.depense)}
          <Text style={{ color: c.texte, fontWeight: '600' }}>Dépense</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[st.actionRapide, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => setForm('revenu')}>
          {icone('arrow-down-left', 18, c.revenu)}
          <Text style={{ color: c.texte, fontWeight: '600' }}>Revenu</Text>
        </TouchableOpacity>
      </View>

      {form === 'depense' && <FormulaireTransaction visible fermer={() => setForm(null)} type="depense" />}
      {form === 'revenu' && <FormulaireTransaction visible fermer={() => setForm(null)} type="revenu" />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100, gap: 2 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icRonde: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#F1F3F1', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  miniLabel: { fontSize: 12 },
  miniVal: { fontSize: 16, fontWeight: '800' },
  alerte: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1, marginBottom: 8 },
  actionRapide: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 1, paddingVertical: 12 },
});
