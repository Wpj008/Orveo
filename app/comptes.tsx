import { resolveIcon } from '../lib/icons';
import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEtat, useStore } from '../lib/store';
import { useTheme } from '../lib/ui';
import { euro, fmtDate } from '../lib/format';
import { soldeCompte, soldesTotaux } from '../lib/calc';
import { Carte, Vide } from '../lib/components';
import { ModaleCompte } from '../lib/formulaires2';

export default function ComptesEcran() {
  const e = useEtat();
  const c = useTheme();
  const router = useRouter();
  const { maj } = useStore();
  const [formVisible, setFormVisible] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [voir, setVoir] = useState<string | null>(null);

  if (!e) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const { total } = soldesTotaux(e);

  const supprimer = (id: string) => {
    maj((b) => ({ ...b, comptes: b.comptes.map(x=>x.id===id?{...x,archive:!x.archive}:x) }));
  };

  const mouvements = (compteId: string) =>
    e.transactions
      .filter((t) => t.compteId === compteId || t.compteDestId === compteId)
      .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => router.back()}>
          <Lucide.ChevronLeft size={20} color={c.texte} />
        </TouchableOpacity>
        <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800', flex: 1 }}>Comptes</Text>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.primaire, borderColor: c.primaire }]} onPress={() => { setEdit(null); setFormVisible(true); }}>
          <Lucide.Plus size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <Carte style={{ backgroundColor: c.primaire, borderColor: c.primaire }}>
        <Text style={{ color: '#EAF2EE', fontSize: 13 }}>Solde total</Text>
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>{euro(total, e.reglages.devise)}</Text>
      </Carte>

      {e.comptes.length === 0 ? (
        <Vide icone="wallet" titre="Aucun compte" texte="Créez au moins un compte pour enregistrer vos transactions." />
      ) : (
        e.comptes.map((cpt) => {
          const I = resolveIcon(cpt.icone);
          const solde = soldeCompte(e, cpt.id);
          const mvts = mouvements(cpt.id);
          return (
            <Carte key={cpt.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[st.icCpt, { backgroundColor: cpt.couleur + '18' }]}>
                  <I size={18} color={cpt.couleur} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.texte, fontWeight: '700', fontSize: 15 }}>{cpt.nom}{cpt.archive ? " (archivé)" : ""}</Text>
                  <Text style={{ color: c.texteSecond, fontSize: 12 }}>Solde initial : {euro(cpt.soldeInitial, e.reglages.devise)}</Text>
                </View>
                <Text style={{ color: solde >= 0 ? c.texte : c.danger, fontWeight: '800', fontSize: 17 }}>{euro(solde, e.reglages.devise)}</Text>
              </View>
              <View style={st.actionsLigne}>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => setVoir(voir === cpt.id ? null : cpt.id)}>
                  <Lucide.History size={14} color={c.texte} />
                  <Text style={{ color: c.texte, fontSize: 12, fontWeight: '600' }}>Mouvements ({mvts.length})</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => { setEdit(cpt); setFormVisible(true); }}>
                  <Lucide.Pencil size={14} color={c.texte} />
                </TouchableOpacity>
                {e.comptes.length > 1 && (
                  <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.danger + '15' }]} onPress={() => supprimer(cpt.id)}>
                    <Lucide.Archive size={14} color={c.danger} /><Text style={{color:c.texteSecond}}>{cpt.archive?"Réactiver":"Archiver"}</Text>
                  </TouchableOpacity>
                )}
              </View>
              {voir === cpt.id && (
                <View style={{ marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bordure, paddingTop: 8 }}>
                  {mvts.length === 0 ? (
                    <Text style={{ color: c.texteSecond, fontSize: 12, textAlign: 'center', paddingVertical: 6 }}>Aucun mouvement.</Text>
                  ) : (
                    mvts.slice(0, 15).map((t) => {
                      const entrant = t.type === 'revenu' || (t.type === 'transfert' && t.compteDestId === cpt.id);
                      const sortant = t.type === 'depense' || (t.type === 'transfert' && t.compteId === cpt.id);
                      return (
                        <View key={t.id} style={st.mvt}>
                          <Text style={{ color: c.texte, fontSize: 12, flex: 1 }} numberOfLines={1}>
                            {fmtDate(t.date)} · {t.type === 'transfert' ? 'Transfert' : t.note || t.source || 'Transaction'}
                          </Text>
                          <Text style={{ color: entrant ? c.revenu : sortant ? c.depense : c.texte, fontWeight: '700', fontSize: 12 }}>
                            {entrant ? '+' : '−'}{euro(t.montant, e.reglages.devise)}
                          </Text>
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </Carte>
          );
        })
      )}

      {formVisible && <ModaleCompte visible={formVisible} fermer={() => { setFormVisible(false); setEdit(null); }} init={edit} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  retour: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icCpt: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actionsLigne: { flexDirection: 'row', gap: 8, marginTop: 10 },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  mvt: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, gap: 8 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
