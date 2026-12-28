import { iso,parseISO,addMonths } from '../../lib/format';
import { confirmer } from '../../lib/platform';
import { resolveIcon } from '../../lib/icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from '../../lib/store';
import { useTheme } from '../../lib/ui';
import { euro, aujourdhui, fmtDate, num } from '../../lib/format';
import { calcBudgets, depensesMois, fenetreMoisPrecedent, fenetreMois, BudgetCalc } from '../../lib/calc';
import { Carte, TitreSection, Progression, Bouton, Vide, Badge } from '../../lib/components';
import { ModaleBudget } from '../../lib/formulaires2';

export default function BudgetsEcran() {
  const e = useEtat();
  const c = useTheme();
  const { maj } = useStore();
  const [dateRef,setDateRef]=useState(aujourdhui());
  const [formVisible, setFormVisible] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);

  const d = useMemo(() => {
    if (!e) return null;
    const auj = dateRef;
    const calc = calcBudgets(e, auj);
    const global = calc.find((b) => !b.budget.categorieId && b.budget.periode === 'mensuel');
    const parCat = calc.filter((b) => b!==global);
    const fp = fenetreMoisPrecedent(auj, e.reglages.debutMois);
    const f = fenetreMois(auj, e.reglages.debutMois);
    const prec = depensesMois(e, fp);
    return { calc, global, parCat, prec, f, auj };
  }, [e,dateRef]);

  if (!e || !d) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const supprimer = (id: string) => {
    maj((b) => ({ ...b, budgets: b.budgets.filter((x) => x.id !== id) }));
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <Text style={{ color: c.texte, fontSize: 22, fontWeight: '800' }}>Budgets</Text>
        <TouchableOpacity style={[st.btnAjout, { backgroundColor: c.primaire }]} onPress={() => { setEdit(null); setFormVisible(true); }}>
          <Lucide.Plus size={18} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700' }}>Nouveau</Text>
        </TouchableOpacity>
      </View>

      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingVertical:12}}><TouchableOpacity onPress={()=>setDateRef(iso(addMonths(parseISO(dateRef),-1)))} accessibilityLabel="Période précédente"><Lucide.ChevronLeft color={c.texte}/></TouchableOpacity><Text style={{color:c.texte,fontWeight:"700"}}>{fmtDate(d.f.debut)} – {fmtDate(d.f.fin)}</Text><TouchableOpacity onPress={()=>setDateRef(iso(addMonths(parseISO(dateRef),1)))} accessibilityLabel="Période suivante"><Lucide.ChevronRight color={c.texte}/></TouchableOpacity></View>
      {d.calc.length === 0 ? (
        <Vide icone="gauge" titre="Aucun budget" texte="Créez un budget global ou par catégorie pour suivre vos plafonds." />
      ) : (
        <>
          {d.global && (
            <Carte style={{ borderWidth: 2, borderColor: d.global.pct >= 100 ? c.danger : c.primaire }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: c.texte, fontSize: 16, fontWeight: '800' }}>Budget global</Text>
                <Badge texte={`${Math.round(d.global.pct)} %`} couleur={d.global.pct >= 100 ? c.danger : d.global.pct >= 80 ? c.alerte : c.ok} />
              </View>
              <Text style={{ color: c.texte, fontSize: 26, fontWeight: '800', marginTop: 6 }}>
                {euro(d.global.depense, e.reglages.devise)}
                <Text style={{ color: c.texteSecond, fontSize: 14, fontWeight: '500' }}> / {euro(d.global.plafond, e.reglages.devise)}</Text>
              </Text>
              <Progression pct={d.global.pct} hauteur={12} />
              <Text style={{ color: c.texteSecond, fontSize: 13, marginTop: 8 }}>
                {d.global.reste >= 0
                  ? `${euro(d.global.reste, e.reglages.devise)} restants${d.global.resteParJour != null ? ` · ≈ ${euro(d.global.resteParJour, e.reglages.devise)} / jour jusqu'au ${fmtDate(d.global.fenetre.fin)}` : ''}`
                  : `${euro(-d.global.reste, e.reglages.devise)} de dépassement`}
              </Text>
              <Text style={{ color: c.texteSecond, fontSize: 12, marginTop: 2 }}>
                Mois précédent : {euro(d.prec, e.reglages.devise)} de dépenses
                {d.prec > 0 ? ` (${d.global.depense > d.prec ? '+' : ''}${num(((d.global.depense - d.prec) / d.prec) * 100)} %)` : ''}
              </Text>
              <View style={st.actionsLigne}>
                <TouchableOpacity onPress={() => { setEdit(d.global!.budget); setFormVisible(true); }} style={[st.miniBtn, { backgroundColor: c.entree }]}>
                  <Lucide.Pencil size={14} color={c.texte} /><Text style={{ color: c.texte, fontSize: 12, fontWeight: '600' }}>Modifier</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmer("Supprimer le budget","Confirmer ?",()=>supprimer(d.global!.budget.id))} style={[st.miniBtn, { backgroundColor: c.danger + '15' }]}>
                  <Lucide.Trash2 size={14} color={c.danger} /><Text style={{ color: c.danger, fontSize: 12, fontWeight: '600' }}>Supprimer</Text>
                </TouchableOpacity>
              </View>
            </Carte>
          )}

          <TitreSection texte="Autres budgets" />
          {d.parCat.length === 0 ? (
            <Carte><Text style={{ color: c.texteSecond, fontSize: 13, textAlign: 'center', paddingVertical: 12 }}>Aucun autre budget. Créez-en un avec « Nouveau » et choisissez une catégorie.</Text></Carte>
          ) : (
            d.parCat.map((b) => {
              const cat = e.categories.find((x) => x.id === b.budget.categorieId);
              const Ic = resolveIcon(cat?.icone ?? 'tag');
              return (
                <Carte key={b.budget.id}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <View style={[st.icCat, { backgroundColor: (cat?.couleur ?? c.primaire) + '18' }]}>
                      <Ic size={16} color={cat?.couleur ?? c.primaire} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.texte, fontWeight: '700', fontSize: 14 }}>{cat?.nom ?? 'Budget global'}</Text>
                      <Text style={{ color: c.texteSecond, fontSize: 12 }}>{b.budget.periode === 'hebdomadaire' ? 'Hebdomadaire' : b.budget.periode === 'annuel' ? 'Annuel' : 'Mensuel'}</Text>
                    </View>
                    <Badge texte={`${Math.round(b.pct)} %`} couleur={b.pct >= 100 ? c.danger : b.pct >= 80 ? c.alerte : c.ok} />
                  </View>
                  <Progression pct={b.pct} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                    <Text style={{ color: c.depense, fontSize: 13, fontWeight: '600' }}>{euro(b.depense, e.reglages.devise)}</Text>
                    <Text style={{ color: c.texteSecond, fontSize: 13 }}>{b.reste >= 0 ? `${euro(b.reste, e.reglages.devise)} restants` : `${euro(-b.reste, e.reglages.devise)} de trop`}</Text>
                  </View>
                  {b.budget.reporterReste && b.reste > 0 && (
                    <Text style={{ color: c.epargne, fontSize: 12, marginTop: 3 }}>Report inclus : {euro(b.report, e.reglages.devise)} · plafond {euro(b.plafond,e.reglages.devise)}</Text>
                  )}
                  <View style={st.actionsLigne}>
                    <TouchableOpacity onPress={() => { setEdit(b.budget); setFormVisible(true); }} style={[st.miniBtn, { backgroundColor: c.entree }]}>
                      <Lucide.Pencil size={14} color={c.texte} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => confirmer("Supprimer le budget","Confirmer ?",()=>supprimer(b.budget.id))} style={[st.miniBtn, { backgroundColor: c.danger + '15' }]}>
                      <Lucide.Trash2 size={14} color={c.danger} />
                    </TouchableOpacity>
                  </View>
                </Carte>
              );
            })
          )}
        </>
      )}

      {formVisible && <ModaleBudget visible={formVisible} fermer={() => setFormVisible(false)} init={edit} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  btnAjout: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  icCat: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  actionsLigne: { flexDirection: 'row', gap: 8, marginTop: 10 },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 9 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
