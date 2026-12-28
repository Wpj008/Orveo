import { resumePeriode } from '../../lib/calc';
import { csvTransactions, htmlSafe } from '../../lib/export';
import { exporterFichier, message } from '../../lib/platform';
import { Platform } from 'react-native';
import { dateValide } from '../../lib/format';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, TextInput } from 'react-native';
import * as Lucide from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useEtat, useStore } from '../../lib/store';
import { useTheme } from '../../lib/ui';
import { euro, num, aujourdhui, parseISO, uid, iso, addDays, addMonths } from '../../lib/format';
import {
  fenetreMois, fenetreAnnee, depenses as toutesDepenses, revenus as tousRevenus, parCategorie, parSource,
  calcBudgets, epargneTotale, epargneObjectif, dettesReseau, resteDette, serieMensuelle, estRecu, soldesTotaux,
  totalAbonnements, fenetreMoisPrecedent,
} from '../../lib/calc';
import { Carte, TitreSection, Bouton, Chip, Vide } from '../../lib/components';
import type { Fenetre } from '../../lib/calc';

type ModeRapport = 'mensuel' | 'annuel' | 'personnalise';

function fmtE(n: number, devise: string) { return euro(n, devise); }
function dateFr(s: string) { return parseISO(s).toLocaleDateString('fr-FR'); }

export default function RapportsEcran() {
  const e = useEtat();
  const c = useTheme();
  const { maj } = useStore();
  const [mode, setMode] = useState<ModeRapport>('mensuel');
  const [dateRef, setDateRef] = useState(aujourdhui());
  const [debutPerso, setDebutPerso] = useState(iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [finPerso, setFinPerso] = useState(aujourdhui());
  const [catsChoisies,setCatsChoisies]=useState<string[]>([]);
  const [comptesChoisis, setComptesChoisis] = useState<string[]>([]);
  const [occupe, setOccupe] = useState(false);

  const fenetre: Fenetre = useMemo(() => {
    if (mode === 'personnalise') return { debut: debutPerso, fin: finPerso };
    if (mode === 'annuel') return fenetreAnnee(dateRef, e.reglages.debutMois);
    return fenetreMois(dateRef, e.reglages.debutMois);
  }, [mode, dateRef, debutPerso, finPerso, e.reglages.debutMois]);

  const precedent: Fenetre = useMemo(() => {
    if(mode==='mensuel')return fenetreMoisPrecedent(dateRef,e.reglages.debutMois);
    if(mode==='annuel')return fenetreAnnee(iso(addMonths(parseISO(dateRef),-12)),e.reglages.debutMois);
    const jours = Math.max(1, (parseISO(fenetre.fin).getTime() - parseISO(fenetre.debut).getTime()) / 86400000 + 1);
    const fin = iso(addDays(parseISO(fenetre.debut), -1));
    const debut = iso(addDays(parseISO(fin), -(jours - 1)));
    return { debut, fin };
  }, [fenetre,mode,dateRef,e.reglages.debutMois]);

  const decaler = (n: number) => {
    const d = parseISO(dateRef);
    if (mode === 'annuel') setDateRef(iso(addMonths(d,n*12)));
    else setDateRef(iso(addMonths(d,n)));
  };

  const rapport = useMemo(() => {
    if (!e) return null;
    const dansC = (t: any) => comptesChoisis.length === 0 || comptesChoisis.includes(t.compteId);
    const scope = {...e, transactions:e.transactions.filter(t=>(dansC(t) || (t.type==='transfert' && comptesChoisis.includes(t.compteDestId??""))) && (catsChoisies.length===0||catsChoisies.includes(t.categorieId??""))), mouvements:e.mouvements.filter(m=>dansC(m))};
    const resume = resumePeriode(scope,fenetre);
    let rev = resume.rev, dep = resume.dep, epa = resume.epa;

    let revP = 0, depP = 0;
    for (const t of tousRevenus(scope)) if (t.date >= precedent.debut && t.date <= precedent.fin && dansC(t) && estRecu(t)) revP += t.montant;
    for (const t of toutesDepenses(scope)) if (t.date >= precedent.debut && t.date <= precedent.fin && dansC(t)) depP += t.montant;

    const cats = parCategorie(scope, fenetre);
    const srcs = parSource(scope, fenetre);
    const budgets = calcBudgets(scope, fenetre.fin);
    const dettes = dettesReseau(e);
    const serie = serieMensuelle(e, 12);
    const plusEconome = [...serie].sort((a, b) => a.depenses - b.depenses)[0];
    const taux = resume.taux;
    const tauxP = revP > 0 ? ((revP - depP) / revP) * 100 : 0;

    const observations: string[] = [];
    if (cats.length > 1) {
      const [prem, deux] = cats;
      observations.push(`Plus grosse catégorie de dépenses : ${prem.nom} (${euro(prem.montant, e.reglages.devise)}).`);
    }
    for (const b of budgets) {
      if (b.pct >= 100) observations.push(`Budget dépassé : ${b.budget.categorieId ? e.categories.find((x) => x.id === b.budget.categorieId)?.nom ?? 'Budget' : 'Budget global'} (${Math.round(b.pct)} %).`);
    }
    if (plusEconome && plusEconome.depenses > 0) observations.push(`Mois le plus économe des 12 derniers : ${plusEconome.cle} (${euro(plusEconome.depenses, e.reglages.devise)}).`);
    const abos = [...e.abonnements].filter((a) => a.actif).sort((a, b) => b.montant - a.montant).slice(0, 3);
    if (abos.length) observations.push(`Abonnements les plus coûteux : ${abos.map((a) => `${a.nom} (${euro(a.montant, e.reglages.devise)})`).join(', ')}.`);

    return { rev, dep, epa, net: resume.net, attendu: resume.attendu, taux, revP, depP, tauxP, cats, srcs, budgets, dettes, observations, serie };
  }, [e, fenetre, precedent, comptesChoisis,catsChoisies]);

  const periodeLabel = mode === 'annuel'
    ? `Année ${parseISO(dateRef).getFullYear()}`
    : mode === 'personnalise'
    ? `Du ${dateFr(debutPerso)} au ${dateFr(finPerso)}`
    : parseISO(fenetre.debut).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  if (!e || !rapport) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const htmlRapport = () => {
    const lig = (a: string, b: string, couleur = '#1D2B24') => `<tr><td style="padding:4px 0;color:#444">${htmlSafe(a)}</td><td style="text-align:right;font-weight:700;color:${couleur}">${htmlSafe(b)}</td></tr>`;
    const sec = (t: string) => `<h2 style="font-size:15px;color:#1F6F54;margin:18px 0 6px;border-bottom:2px solid #1F6F54;padding-bottom:4px">${t}</h2>`;
    const cats = rapport.cats.map((x) => lig(x.nom, euro(x.montant, e.reglages.devise))).join('');
    const srcs = rapport.srcs.map((x) => lig(x.nom, euro(x.montant, e.reglages.devise))).join('');
    const buds = rapport.budgets.map((b) => lig(b.budget.categorieId ? e.categories.find((x) => x.id === b.budget.categorieId)?.nom ?? '—' : 'Budget global', `${euro(b.depense, e.reglages.devise)} / ${euro(b.plafond, e.reglages.devise)} (${Math.round(b.pct)} %)`)).join('');
    const objs = e.objectifs.map((o) => lig(o.nom, `${euro(epargneObjectif(e, o.id), e.reglages.devise)} / ${euro(o.montantCible, e.reglages.devise)}`)).join('');
    const det = e.dettes.map((dt) => lig(`${dt.sens === 'prete' ? 'Prêté à' : 'Emprunté à'} ${dt.personne}`, euro(resteDette(e, dt.id), e.reglages.devise))).join('');
    const abos = e.abonnements.filter((a) => a.actif).map((a) => lig(a.nom, `${euro(a.montant, e.reglages.devise)} / ${a.frequence}`)).join('');
    const obs = rapport.observations.map((o) => `<li style="margin:4px 0;color:#444">${htmlSafe(o)}</li>`).join('');
    const dev = e.reglages.devise;
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;padding:28px;color:#1D2B24}h1{color:#1F6F54;font-size:22px;margin:0}.periode{color:#777;margin:4px 0 0}</style></head><body>
<h1>Rapport financier</h1><p class="periode">${htmlSafe(periodeLabel)}</p>
${sec('Résumé')}
<div aria-label="Comparaison des montants" style="padding:8px 0">${[['Revenus reçus',rapport.rev,'#1F8A5B'],['Dépenses',rapport.dep,'#C0463B'],['Épargne',rapport.epa,'#2B6CB0']].map(([label,value,color])=>`<div style="margin:5px 0;font-size:12px">${label} · ${euro(Number(value),dev)}<div style="height:10px;background:#E6ECE8;border-radius:4px"><div style="width:${Math.max(0,Number(value))/Math.max(1,rapport.rev,rapport.dep,rapport.epa)*100}%;height:10px;border-radius:4px;background:${color}"></div></div></div>`).join('')}</div>
<table style="width:100%;font-size:13px">${lig('Revenus', fmtE(rapport.rev, dev), '#1F8A5B')}${lig('Revenus attendus',fmtE(rapport.attendu,dev))}${lig('Dépenses', fmtE(rapport.dep, dev), '#C0463B')}${lig('Épargne versée', fmtE(rapport.epa, dev), '#2B6CB0')}${lig('Solde net', fmtE(rapport.net, dev))}${lig("Taux d'épargne", `${rapport.taux === null ? "—" : num(rapport.taux)+" %"}`)}${lig('Période précédente (rev / dép)', `${fmtE(rapport.revP, dev)} / ${fmtE(rapport.depP, dev)}`)}</table>
${rapport.srcs.length ? sec('Revenus par source') + `<table style="width:100%;font-size:13px">${srcs}</table>` : ''}
${rapport.cats.length ? sec('Dépenses par catégorie') + `<table style="width:100%;font-size:13px">${cats}</table>` : ''}
${buds ? sec('État des budgets') + `<table style="width:100%;font-size:13px">${buds}</table>` : ''}
${abos ? sec('Abonnements actifs') + `<table style="width:100%;font-size:13px">${abos}</table>` : ''}
${objs ? sec('Objectifs d’épargne') + `<table style="width:100%;font-size:13px">${objs}</table>` : ''}
${det ? sec('Dettes et remboursements') + `<table style="width:100%;font-size:13px">${det}</table>` : ''}
${obs ? sec('Observations') + `<ul style="font-size:13px;padding-left:18px;margin:6px 0">${obs}</ul>` : ''}
<p style="color:#999;font-size:10px;margin-top:24px">Généré le ${dateFr(aujourdhui())} · Données locales</p>
</body></html>`;
  };

  const genererPDF = async () => {
    setOccupe(true);
    try {
      if (!dateValide(fenetre.debut)||!dateValide(fenetre.fin)||fenetre.debut>fenetre.fin) throw Error('Période invalide.');
      if (Platform.OS === 'web') {
        const w=window.open('', '_blank');
        if(!w) throw Error('Autorisez les fenêtres contextuelles.');
        w.document.open();w.document.write(htmlRapport());w.document.close();w.focus();setTimeout(()=>w.print(),200);
      } else {
        const {uri}=await Print.printToFileAsync({html:htmlRapport()});
        if (!(await Sharing.isAvailableAsync())) throw Error('Partage non disponible.');
        await Sharing.shareAsync(uri,{mimeType:'application/pdf',dialogTitle:'Rapport financier'});
      }
      maj((b) => ({
        ...b,
        reglages: {
          ...b.reglages,
          rapports: [{ id: uid(), titre: `Rapport ${mode === 'annuel' ? 'annuel' : mode === 'mensuel' ? 'mensuel' : 'personnalisé'}`, periodeLabel, dateGenere: new Date().toISOString() }, ...b.reglages.rapports].slice(0, 20),
        },
      }));
    } catch (err) { message("Rapport impossible",err instanceof Error ? err.message : "Réessayez."); }
    setOccupe(false);
  };

  const exporterCSV = async () => {
    setOccupe(true);
    try {
      if (!dateValide(fenetre.debut)||!dateValide(fenetre.fin)||fenetre.debut>fenetre.fin) throw Error('Période invalide.');
      const tx=e.transactions.filter(t=>t.date>=fenetre.debut&&t.date<=fenetre.fin&&(catsChoisies.length===0||catsChoisies.includes(t.categorieId??""))&&(comptesChoisis.length===0||comptesChoisis.includes(t.compteId)||comptesChoisis.includes(t.compteDestId??'')));
      await exporterFichier('orveo-transactions.csv',csvTransactions(e,tx),'text/csv;charset=utf-8');
    } catch(err) { message('Export impossible',err instanceof Error ? err.message : 'Réessayez.'); }
    setOccupe(false);
  };

  const basculCompte = (id: string) => {
    setComptesChoisis((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <Text style={{ color: c.texte, fontSize: 22, fontWeight: '800' }}>Rapports</Text>

      <View style={st.chips}>
        <Chip label="Mensuel" actif={mode === 'mensuel'} onPress={() => setMode('mensuel')} />
        <Chip label="Annuel" actif={mode === 'annuel'} onPress={() => setMode('annuel')} />
        <Chip label="Personnalisé" actif={mode === 'personnalise'} onPress={() => setMode('personnalise')} />
      </View>

      {mode !== 'personnalise' ? (
        <View style={st.nav}>
          <TouchableOpacity onPress={() => decaler(-1)} hitSlop={8}><Lucide.ChevronLeft size={22} color={c.texte} /></TouchableOpacity>
          <Text style={{ color: c.texte, fontWeight: '700', fontSize: 15 }}>{periodeLabel}</Text>
          <TouchableOpacity onPress={() => decaler(1)} hitSlop={8}><Lucide.ChevronRight size={22} color={c.texte} /></TouchableOpacity>
        </View>
      ) : (
        <Carte>
          <Text style={{ color: c.texteSecond, fontSize: 12, marginBottom: 6 }}>Du (AAAA-MM-JJ)</Text>
          <TextInput style={[st.input, { backgroundColor: c.entree, color: c.texte, borderColor: c.bordure }]} value={debutPerso} onChangeText={setDebutPerso} placeholder="2026-01-01" placeholderTextColor={c.texteSecond} />
          <Text style={{ color: c.texteSecond, fontSize: 12, marginVertical: 6 }}>Au (AAAA-MM-JJ)</Text>
          <TextInput style={[st.input, { backgroundColor: c.entree, color: c.texte, borderColor: c.bordure }]} value={finPerso} onChangeText={setFinPerso} placeholder={aujourdhui()} placeholderTextColor={c.texteSecond} />
        </Carte>
      )}

      <Carte>
        <TitreSection texte="Comptes à inclure" />
        <Text style={{ color: c.texteSecond, fontSize: 12, marginBottom: 8 }}>Aucune sélection = tous les comptes.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {e.comptes.map((cpt) => (
            <Chip key={cpt.id} label={cpt.nom} actif={comptesChoisis.includes(cpt.id)} onPress={() => basculCompte(cpt.id)} couleur={cpt.couleur} />
          ))}
        </View>
      </Carte>

      <Carte><TitreSection texte="Catégories à inclure"/><Text style={{color:c.texteSecond}}>Aucune sélection = toutes les catégories.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{e.categories.map(cat=><Chip key={cat.id} label={cat.nom} actif={catsChoisies.includes(cat.id)} onPress={()=>setCatsChoisies(prev=>prev.includes(cat.id)?prev.filter(x=>x!==cat.id):[...prev,cat.id])}/>)}</View></Carte>
      {/* Résumé */}
      <Carte>
        <TitreSection texte="Résumé" />
        <View style={{ gap: 6 }}>
          {[
            ['Revenus reçus', euro(rapport.rev, e.reglages.devise), c.revenu],
            ['Revenus attendus', euro(rapport.attendu, e.reglages.devise), c.texteSecond],
            ['Dépenses', euro(rapport.dep, e.reglages.devise), c.depense],
            ['Épargne versée', euro(rapport.epa, e.reglages.devise), c.epargne],
            ['Solde net', euro(rapport.net, e.reglages.devise), rapport.net >= 0 ? c.texte : c.danger],
            ["Taux d'épargne", `${rapport.taux === null ? "—" : num(rapport.taux)+" %"}`, c.texte],
          ].map(([k, v, col]) => (
            <View key={k} style={st.ligne}>
              <Text style={{ color: c.texteSecond, fontSize: 13 }}>{k}</Text>
              <Text style={{ color: col as string, fontWeight: '700', fontSize: 14 }}>{v}</Text>
            </View>
          ))}
          <View style={[st.ligne, { borderBottomWidth: 0 }]}>
            <Text style={{ color: c.texteSecond, fontSize: 12 }}>vs période précédente</Text>
            <Text style={{ color: c.texteSecond, fontSize: 12 }}>
              rev {euro(rapport.revP, e.reglages.devise)} · dép {euro(rapport.depP, e.reglages.devise)}
            </Text>
          </View>
        </View>
      </Carte>

      {/* Détails */}
      {rapport.cats.length > 0 && (
        <Carte>
          <TitreSection texte="Dépenses par catégorie" />
          {rapport.cats.slice(0, 8).map((x) => (
            <View key={x.nom} style={st.ligne}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: x.couleur }} />
                <Text style={{ color: c.texte, fontSize: 13 }}>{x.nom}</Text>
              </View>
              <Text style={{ color: c.texte, fontWeight: '600', fontSize: 13 }}>{euro(x.montant, e.reglages.devise)}</Text>
            </View>
          ))}
        </Carte>
      )}
      {rapport.srcs.length > 0 && (
        <Carte>
          <TitreSection texte="Revenus par source" />
          {rapport.srcs.map((x) => (
            <View key={x.nom} style={st.ligne}>
              <Text style={{ color: c.texte, fontSize: 13 }}>{x.nom}</Text>
              <Text style={{ color: c.revenu, fontWeight: '600', fontSize: 13 }}>{euro(x.montant, e.reglages.devise)}</Text>
            </View>
          ))}
        </Carte>
      )}

      {rapport.observations.length > 0 && (
        <Carte>
          <TitreSection texte="Observations" />
          {rapport.observations.map((o, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <Lucide.Info size={14} color={c.epargne} style={{ marginTop: 2 }} />
              <Text style={{ color: c.texteSecond, fontSize: 13, flex: 1 }}>{o}</Text>
            </View>
          ))}
        </Carte>
      )}

      <Bouton label={occupe ? 'Génération…' : 'Générer le rapport PDF'} onPress={genererPDF} desactive={occupe} />
      <Bouton label="Exporter la sélection (CSV)" variante="secondaire" onPress={exporterCSV} desactive={occupe} />

      {e.reglages.rapports.length > 0 && (
        <Carte>
          <TitreSection texte="Rapports générés" />
          {e.reglages.rapports.map((r) => (
            <View key={r.id} style={st.ligne}>
              <View>
                <Text style={{ color: c.texte, fontSize: 13, fontWeight: '600' }}>{r.titre}</Text>
                <Text style={{ color: c.texteSecond, fontSize: 11 }}>{r.periodeLabel} · {new Date(r.dateGenere).toLocaleDateString('fr-FR')}</Text>
              </View>
              <TouchableOpacity onPress={() => maj((b) => ({ ...b, reglages: { ...b.reglages, rapports: b.reglages.rapports.filter((x) => x.id !== r.id) } }))} hitSlop={6}>
                <Lucide.Trash2 size={15} color={c.danger} />
              </TouchableOpacity>
            </View>
          ))}
        </Carte>
      )}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100, gap: 2 },
  chips: { flexDirection: 'row', gap: 6, marginVertical: 12 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 8 },
  ligne: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(128,128,128,0.25)' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 15 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
