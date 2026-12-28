import { epargneNette } from '../../lib/calc';
import { confirmer, message } from '../../lib/platform';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from '../../lib/store';
import { useTheme } from '../../lib/ui';
import { euro, aujourdhui, fmtDate, parseISO, num, iso } from '../../lib/format';
import { epargneObjectif, epargneTotale, serieEpargne, soldesTotaux, fenetreMois, revenusMois, depensesMois, joursRestants } from '../../lib/calc';
import { Carte, TitreSection, Progression, Vide, Badge, Bouton } from '../../lib/components';
import { ModaleObjectif, ModaleVersement } from '../../lib/formulaires2';
import { Courbes } from '../../lib/graphiques';
import type { MouvementEpargne } from '../../lib/types';

export default function EpargneEcran() {
  const e = useEtat();
  const c = useTheme();
  const { maj } = useStore();
  const [formObj, setFormObj] = useState(false);
  const [editObj, setEditObj] = useState<any | null>(null);
  const [versement, setVersement] = useState<string | null>(null);
  const [voirMouvements, setVoirMouvements] = useState<string | null>(null);

  const d = useMemo(() => {
    if (!e) return null;
    const auj = aujourdhui();
    const objs = e.objectifs.map((o) => {
      const ep = epargneObjectif(e, o.id);
      const pct = o.montantCible > 0 ? Math.min(100, (ep / o.montantCible) * 100) : 0;
      let parMois: number | null = null;
      if (o.dateLimite) {
        const moisRest = Math.max(1, (parseISO(o.dateLimite).getTime() - parseISO(auj).getTime()) / (30.44 * 86400000));
        parMois = Math.max(0, (o.montantCible - ep) / moisRest);
      }
      return { ...o, epargne: ep, pct, parMois, enRetard: !!(o.dateLimite && o.dateLimite < auj && ep < o.montantCible) };
    });
    const fm = fenetreMois(auj, e.reglages.debutMois);
    const revM = revenusMois(e, fm);
    const epargneM = epargneNette(e, fm);
    const serie = serieEpargne(e, 6);
    return {
      objs, total: epargneNette(e,{debut:"0000-01-01",fin:auj}), serie, auj,
      tauxMois: revM > 0 ? (epargneM / revM) * 100 : null, epargneM,
      historique: [...e.mouvements].sort((a, b) => b.date.localeCompare(a.date)) as MouvementEpargne[],
    };
  }, [e]);

  if (!e || !d) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const supprimerObjectif = (id: string) => {
    maj((b) => ({
      ...b,
      objectifs: b.objectifs.filter((x) => x.id !== id),
      mouvements: b.mouvements.filter((m) => m.objectifId !== id),
    }));
  };

  const nomObjectif = (id: string) => e.objectifs.find((o) => o.id === id)?.nom ?? 'Objectif';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <Text style={{ color: c.texte, fontSize: 22, fontWeight: '800' }}>Épargne & objectifs</Text>
        <TouchableOpacity style={[st.btnAjout, { backgroundColor: c.primaire }]} onPress={() => { setEditObj(null); setFormObj(true); }}>
          <Lucide.Plus size={18} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '700' }}>Objectif</Text>
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Total épargné</Text>
          <Text style={{ color: c.epargne, fontSize: 22, fontWeight: '800' }}>{euro(d.total, e.reglages.devise)}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Taux d’épargne du mois</Text>
          <Text style={{ color: c.texte, fontSize: 22, fontWeight: '800' }}>{d.tauxMois === null ? "—" : num(d.tauxMois)+" %"}</Text>
        </Carte>
      </View>

      {d.objs.length === 0 ? (
        <Vide icone="target" titre="Aucun objectif" texte="Créez un objectif (fonds d'urgence, voyage…) et suivez sa progression." />
      ) : (
        d.objs.map((o) => (
          <Carte key={o.id}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={[st.icObj, { backgroundColor: (o.couleur ?? c.primaire) + '18' }]}>
                <Lucide.Target size={18} color={o.couleur ?? c.primaire} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: c.texte, fontWeight: '700', fontSize: 15 }}>{o.nom}</Text>
                  {o.enRetard && <Badge texte="En retard" couleur={c.danger} />}
                </View>
                <Text style={{ color: c.texteSecond, fontSize: 12 }}>
                  {euro(o.epargne, e.reglages.devise)} / {euro(o.montantCible, e.reglages.devise)}
                  {o.dateLimite ? ` · échéance ${fmtDate(o.dateLimite)}` : ''}
                </Text>
              </View>
              <Text style={{ color: c.texte, fontWeight: '800' }}>{Math.round(o.pct)} %</Text>
            </View>
            <Progression pct={o.pct} hauteur={10} couleurs={[o.couleur ?? c.primaire, c.alerte, c.danger]} />
            {o.parMois != null && o.pct < 100 && (
              <Text style={{ color: c.texteSecond, fontSize: 12, marginTop: 6 }}>
                Pour tenir l’échéance : ≈ {euro(o.parMois, e.reglages.devise)} / mois
              </Text>
            )}
            <View style={st.actionsLigne}>
              <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.primaireDoux }]} onPress={() => setVersement(o.id)}>
                <Lucide.PiggyBank size={14} color={c.primaire} />
                <Text style={{ color: c.primaire, fontSize: 12, fontWeight: '700' }}>Mouvement</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => setVoirMouvements(voirMouvements === o.id ? null : o.id)}>
                <Lucide.History size={14} color={c.texte} />
                <Text style={{ color: c.texte, fontSize: 12, fontWeight: '600' }}>Historique</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => { setEditObj(o); setFormObj(true); }}>
                <Lucide.Pencil size={14} color={c.texte} />
              </TouchableOpacity>
              <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.danger + '15' }]} onPress={() => confirmer("Supprimer l’objectif", "Supprimer aussi ses affectations ? Vos comptes ne sont pas modifiés.",()=>supprimerObjectif(o.id))}>
                <Lucide.Trash2 size={14} color={c.danger} />
              </TouchableOpacity>
            </View>
            {voirMouvements === o.id && (
              <View style={{ marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bordure, paddingTop: 8 }}>
                {e.mouvements.filter((m) => m.objectifId === o.id).length === 0 ? (
                  <Text style={{ color: c.texteSecond, fontSize: 12, textAlign: 'center', paddingVertical: 6 }}>Aucun mouvement enregistré.</Text>
                ) : (
                  e.mouvements.filter((m) => m.objectifId === o.id).sort((a, b) => b.date.localeCompare(a.date)).map((m) => (
                    <View key={m.id} style={st.mvt}>
                      <Text style={{ color: c.texte, fontSize: 13, flex: 1 }}>{fmtDate(m.date)}{m.prevu?" · prévu":""}{m.note ? ` · ${m.note}` : ''}</Text>
                      <Text style={{ color: m.type === 'versement' ? c.revenu : c.danger, fontWeight: '700', fontSize: 13 }}>
                        {m.type === 'versement' ? '+' : '−'}{euro(m.montant, e.reglages.devise)}
                      </Text>
                      {m.prevu&&<TouchableOpacity accessibilityLabel="Confirmer le mouvement" onPress={()=>{if(m.type==='retrait'&&m.montant>epargneObjectif(e,m.objectifId))return message("Retrait impossible","Épargne insuffisante.");maj(b=>({...b,mouvements:b.mouvements.map(x=>x.id===m.id?{...x,prevu:false,date:aujourdhui()}:x)}))}}><Lucide.Check size={18} color={c.primaire}/></TouchableOpacity>}
                      <TouchableOpacity onPress={() => confirmer("Supprimer ce mouvement ?","Confirmer la suppression.",()=>maj((b) => ({ ...b, mouvements: b.mouvements.filter((x) => x.id !== m.id),occurrencesIgnorees:[...(b.occurrencesIgnorees??[]),m.id] })))} hitSlop={6}>
                        <Lucide.X size={14} color={c.texteSecond} />
                      </TouchableOpacity>
                    </View>
                  ))
                )}
              </View>
            )}
          </Carte>
        ))
      )}

      <TitreSection texte="Évolution de l'épargne (6 mois)" />
      <Carte>
        {d.serie.every((s) => s.cumul === 0) ? (
          <Text style={{ color: c.texteSecond, textAlign: 'center', paddingVertical: 16 }}>Les versements apparaîtront ici.</Text>
        ) : (
          <Courbes series={[{ nom: 'Épargne cumulée', couleur: c.epargne, valeurs: d.serie.map((s) => s.cumul) }]} etiquettes={d.serie.map((s) => s.cle.slice(5, 7))} />
        )}
      </Carte>

      {formObj && <ModaleObjectif visible fermer={() => { setFormObj(false); setEditObj(null); }} init={editObj} />}
      {versement && <ModaleVersement visible fermer={() => setVersement(null)} objectifId={versement} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  btnAjout: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  icObj: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionsLigne: { flexDirection: 'row', gap: 8, marginTop: 12 },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  mvt: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
