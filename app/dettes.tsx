import { message, confirmer } from '../lib/platform';
import { dateValide } from '../lib/format';
import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEtat, useStore } from '../lib/store';
import { useTheme } from '../lib/ui';
import { euro, aujourdhui, fmtDate, parseMontant } from '../lib/format';
import { joursRestants } from '../lib/calc';
import { resteDette, dettesReseau } from '../lib/calc';
import { Carte, TitreSection, Vide, Badge, Champ, Bouton, Modale } from '../lib/components';
import { ModaleDette } from '../lib/formulaires2';
import { uid } from '../lib/format';

export default function DettesEcran() {
  const e = useEtat();
  const c = useTheme();
  const router = useRouter();
  const { maj } = useStore();
  const [formVisible, setFormVisible] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);
  const [remb, setRemb] = useState<any | null>(null);
  const [montantRemb, setMontantRemb] = useState('');
  const [dateRemb,setDateRemb]=useState(aujourdhui());
  const [noteRemb,setNoteRemb]=useState('');
  const [voir, setVoir] = useState<string | null>(null);

  if (!e) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const reseau = dettesReseau(e);
  const auj = aujourdhui();

  const ajouterRemboursement = () => {
    const m = parseMontant(montantRemb);
    if (!remb || m <= 0 || m>resteDette(e,remb.id) || !dateValide(dateRemb) || dateRemb>auj) return message("Remboursement invalide","Vérifiez la date et le montant restant dû.");
    maj((b) => ({
      ...b,
      remboursements: [...b.remboursements, { id: uid(), detteId: remb.id, montant: m, date: dateRemb, note: noteRemb||null }],
    }));
    setMontantRemb('');
    setRemb(null);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => router.back()}>
          <Lucide.ChevronLeft size={20} color={c.texte} />
        </TouchableOpacity>
        <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800', flex: 1 }}>Dettes & remboursements</Text>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.primaire, borderColor: c.primaire }]} onPress={() => { setEdit(null); setFormVisible(true); }}>
          <Lucide.Plus size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Prêté (reste dû)</Text>
          <Text style={{ color: c.revenu, fontSize: 19, fontWeight: '800' }}>{euro(reseau.prete, e.reglages.devise)}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Emprunté (reste dû)</Text>
          <Text style={{ color: c.depense, fontSize: 19, fontWeight: '800' }}>{euro(reseau.emprunte, e.reglages.devise)}</Text>
        </Carte>
      </View>

      {e.dettes.length === 0 ? (
        <Vide icone="hand-coins" titre="Aucune dette" texte="Suivez l'argent prêté ou emprunté et ses remboursements." />
      ) : (
        e.dettes.map((dt) => {
          const reste = resteDette(e, dt.id);
          const paye = dt.montantTotal - reste;
          const pct = dt.montantTotal > 0 ? (paye / dt.montantTotal) * 100 : 0;
          const retard = dt.echeance && dt.echeance < auj && reste > 0;
          const histo = e.remboursements.filter((r) => r.detteId === dt.id).sort((a, b) => b.date.localeCompare(a.date));
          return (
            <Carte key={dt.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[st.icCat, { backgroundColor: dt.sens === 'prete' ? c.revenu + '18' : c.depense + '18' }]}>
                  <Lucide.HandCoins size={17} color={dt.sens === 'prete' ? c.revenu : c.depense} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ color: c.texte, fontWeight: '700', fontSize: 15 }}>{dt.personne}</Text>
                    <Badge texte={dt.sens === 'prete' ? 'Prêté' : 'Emprunté'} couleur={dt.sens === 'prete' ? c.revenu : c.depense} />
                    {retard && <Badge texte="Échéance passée" couleur={c.danger} />}
                  </View>
                  <Text style={{ color: c.texteSecond, fontSize: 12 }}>
                    {euro(paye, e.reglages.devise)} remboursés sur {euro(dt.montantTotal, e.reglages.devise)}
                    {dt.echeance ? ` · échéance ${fmtDate(dt.echeance)}` : ''}
                  </Text>
                  {dt.note ? <Text style={{ color: c.texteSecond, fontSize: 12 }}>{dt.note}</Text> : null}
                </View>
                <Text style={{ color: c.texte, fontWeight: '800' }}>{euro(reste, e.reglages.devise)}</Text>
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: c.entree, marginTop: 8, overflow: 'hidden' }}>
                <View style={{ height: 6, width: `${Math.min(100, pct)}%`, backgroundColor: dt.sens === 'prete' ? c.revenu : c.depense, borderRadius: 3 }} />
              </View>
              <View style={st.actionsLigne}>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.primaireDoux }]} onPress={() => { setRemb(dt); setMontantRemb('');setDateRemb(aujourdhui());setNoteRemb(''); }}>
                  <Lucide.Plus size={14} color={c.primaire} />
                  <Text style={{ color: c.primaire, fontSize: 12, fontWeight: '700' }}>Remboursement</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => setVoir(voir === dt.id ? null : dt.id)}>
                  <Lucide.History size={14} color={c.texte} />
                  <Text style={{ color: c.texte, fontSize: 12, fontWeight: '600' }}>Historique ({histo.length})</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.miniBtn, { backgroundColor: c.danger + '15' }]}
                  onPress={() => maj((b) => ({
                    ...b,
                    dettes: b.dettes.filter((x) => x.id !== dt.id),
                    remboursements: b.remboursements.filter((r) => r.detteId !== dt.id),
                  }))}
                >
                  <Lucide.Trash2 size={14} color={c.danger} />
                </TouchableOpacity>
              </View>
              {voir === dt.id && histo.length > 0 && (
                <View style={{ marginTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.bordure, paddingTop: 6 }}>
                  {histo.map((r) => (
                    <View key={r.id} style={st.mvt}>
                      <Text style={{ color: c.texteSecond, fontSize: 12, flex: 1 }}>{fmtDate(r.date)}</Text>
                      <Text style={{ color: c.texte, fontWeight: '700', fontSize: 12 }}>{euro(r.montant, e.reglages.devise)}</Text>
                      <TouchableOpacity onPress={() => maj((b) => ({ ...b, remboursements: b.remboursements.filter((x) => x.id !== r.id) }))} hitSlop={6}>
                        <Lucide.X size={14} color={c.texteSecond} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </Carte>
          );
        })
      )}

      {formVisible && <ModaleDette visible={formVisible} fermer={() => { setFormVisible(false); setEdit(null); }} init={edit} />}

      <Modale visible={!!remb} fermer={() => setRemb(null)} titre="Nouveau remboursement">
        {remb && (
          <>
            <Text style={{ color: c.texteSecond, fontSize: 13, marginBottom: 10 }}>
              {remb.personne} · reste à payer : {euro(resteDette(e, remb.id), e.reglages.devise)}
            </Text>
            <Champ label="Montant (€)" value={montantRemb} onChange={setMontantRemb} keyboardType="decimal" autoFocus placeholder="0,00" />
            <Champ label="Date (AAAA-MM-JJ)" value={dateRemb} onChange={setDateRemb}/><Champ label="Note" value={noteRemb} onChange={setNoteRemb}/><Bouton label="Enregistrer" onPress={ajouterRemboursement} />
          </>
        )}
      </Modale>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  retour: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  icCat: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  actionsLigne: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  mvt: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
