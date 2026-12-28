import { useRouter } from 'expo-router';
import { payerAbonnement } from '../lib/calc';
import { confirmer } from '../lib/platform';
import { resolveIcon } from '../lib/icons';
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Switch, Alert } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useEtat, useStore } from '../lib/store';
import { useTheme } from '../lib/ui';
import { euro, aujourdhui, fmtDate } from '../lib/format';
import { avancerEcheance, joursRestants } from '../lib/calc';
import { abonnementsActifs, totalAbonnements, prochainsAbonnements, mensualite } from '../lib/calc';
import { Carte, TitreSection, Progression, Vide, Badge } from '../lib/components';
import { ModaleAbonnement } from '../lib/formulaires2';

export default function AbonnementsEcran() {
  const e = useEtat();
  const router=useRouter();
  const c = useTheme();
  const { maj } = useStore();
  const [formVisible, setFormVisible] = useState(false);
  const [edit, setEdit] = useState<any | null>(null);

  const d = useMemo(() => {
    if (!e) return null;
    const auj = aujourdhui();
    const actifs = abonnementsActifs(e);
    const totaux = totalAbonnements(e);
    const suspendus = e.abonnements.filter((a) => !a.actif);
    const echeances = prochainsAbonnements(e, 60);
    return { actifs, totaux, suspendus, echeances, auj };
  }, [e]);

  if (!e || !d) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const supprimer = (id: string) => {
    maj((b) => ({ ...b, abonnements: b.abonnements.filter((x) => x.id !== id) }));
  };

  const basculerActif = (id: string) => {
    maj((b) => ({ ...b, abonnements: b.abonnements.map((a) => (a.id === id ? { ...a, actif: !a.actif } : a)) }));
  };

  const marquerPaye = (aboId: string, date: string) => maj(b=>payerAbonnement(b,aboId,date));

  const iconeCat = (catId: any) => {
    const cat = e.categories.find((x) => x.id === catId);
    const I = resolveIcon(cat?.icone ?? 'calendar-clock');
    return <I size={16} color={cat?.couleur ?? c.alerte} />;
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => router.canGoBack() ? router.back() : router.replace("/")}>
          <Lucide.ChevronLeft size={20} color={c.texte} />
        </TouchableOpacity>
        <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800', flex: 1 }}>Abonnements & charges fixes</Text>
        <TouchableOpacity style={[st.btnAjout, { backgroundColor: c.primaire }]} onPress={() => { setEdit(null); setFormVisible(true); }}>
          <Lucide.Plus size={17} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Coût mensuel</Text>
          <Text style={{ color: c.alerte, fontSize: 20, fontWeight: '800' }}>{euro(d.totaux.mensuel, e.reglages.devise)}</Text>
        </Carte>
        <Carte style={{ flex: 1, marginBottom: 0 }}>
          <Text style={{ color: c.texteSecond, fontSize: 12 }}>Coût annuel</Text>
          <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800' }}>{euro(d.totaux.annuel, e.reglages.devise)}</Text>
        </Carte>
      </View>

      <TitreSection texte="Calendrier des prochains prélèvements" />
      {d.echeances.length === 0 ? (
        <Carte><Text style={{ color: c.texteSecond, fontSize: 13, textAlign: 'center', paddingVertical: 10 }}>Aucune échéance dans les 60 jours.</Text></Carte>
      ) : (
        <Carte>
          {d.echeances.map(({ abo, date }) => {
            const jr = joursRestants(d.auj, date);
            const urgent = jr <= abo.joursRappel;
            return (
              <View key={abo.id + date} style={st.ligneEch}>
                <View style={[st.icEch, { backgroundColor: urgent ? c.alerte + '20' : c.entree }]}>
                  {iconeCat(abo.categorieId)}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.texte, fontWeight: '700', fontSize: 14 }}>{abo.nom}</Text>
                  <Text style={{ color: urgent ? c.alerte : c.texteSecond, fontSize: 12 }}>
                    {fmtDate(date)} · {jr === 0 ? "aujourd'hui" : `dans ${jr} j`} · {abo.frequence}
                  </Text>
                </View>
                <Text style={{ color: c.depense, fontWeight: '800' }}>{euro(abo.montant, e.reglages.devise)}</Text>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.primaireDoux }]} disabled={date > d.auj || date !== abo.prochaineEcheance} accessibilityLabel="Marquer payé" onPress={() => marquerPaye(abo.id, date)}>
                  <Lucide.Check size={15} color={c.primaire} />
                </TouchableOpacity>
              </View>
            );
          })}
        </Carte>
      )}

      <TitreSection texte="Tous les abonnements" />
      {d.actifs.length === 0 && d.suspendus.length === 0 ? (
        <Vide icone="calendar-clock" titre="Aucun abonnement" texte="Ajoutez le loyer, le téléphone, les abonnements de streaming…" />
      ) : (
        <>
          {d.actifs.map((a) => (
            <Carte key={a.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[st.icEch, { backgroundColor: c.alerte + '18' }]}>{iconeCat(a.categorieId)}</View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: c.texte, fontWeight: '700', fontSize: 14 }}>{a.nom}</Text>
                  <Text style={{ color: c.texteSecond, fontSize: 12 }}>
                    {euro(a.montant, e.reglages.devise)} / {a.frequence} · ≈ {euro(mensualite(a.montant, a.frequence), e.reglages.devise)} / mois
                  </Text>
                  <Text style={{ color: c.texteSecond, fontSize: 12 }}>
                    Prochaine échéance : {fmtDate(a.prochaineEcheance)} · rappel {a.joursRappel} j avant
                  </Text>
                  {a.finEssai && <Text style={{ color: c.alerte, fontSize: 12 }}>Essai gratuit jusqu’au {fmtDate(a.finEssai)}</Text>}
                </View>
                <Switch value={a.actif} onValueChange={() => basculerActif(a.id)} />
              </View>
              <View style={st.actionsLigne}>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.entree }]} onPress={() => { setEdit(a); setFormVisible(true); }}>
                  <Lucide.Pencil size={14} color={c.texte} /><Text style={{ color: c.texte, fontSize: 12, fontWeight: '600' }}>Modifier</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.miniBtn, { backgroundColor: c.danger + '15' }]} onPress={() => confirmer("Supprimer l’abonnement","Les paiements passés restent dans les transactions.",()=>supprimer(a.id))}>
                  <Lucide.Trash2 size={14} color={c.danger} />
                </TouchableOpacity>
              </View>
            </Carte>
          ))}
          {d.suspendus.length > 0 && (
            <>
              <TitreSection texte="Suspendus" />
              {d.suspendus.map((a) => (
                <Carte key={a.id} style={{ opacity: 0.65 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: c.texte, fontWeight: '700', fontSize: 14 }}>{a.nom}</Text>
                      <Text style={{ color: c.texteSecond, fontSize: 12 }}>{euro(a.montant, e.reglages.devise)} / {a.frequence}</Text>
                    </View>
                    <Switch value={false} onValueChange={() => basculerActif(a.id)} />
                    <TouchableOpacity onPress={() => confirmer("Supprimer l’abonnement","Les paiements passés restent dans les transactions.",()=>supprimer(a.id))} hitSlop={6}>
                      <Lucide.Trash2 size={15} color={c.danger} />
                    </TouchableOpacity>
                  </View>
                </Carte>
              ))}
            </>
          )}
        </>
      )}

      <Carte><TitreSection texte="Historique des paiements"/>
      {e.transactions.filter(t=>t.abonnementId).sort((a,b)=>b.date.localeCompare(a.date)).map(t=><Text key={t.id} style={{color:c.texte,paddingVertical:6}}>{fmtDate(t.date)} · {t.note ?? 'Abonnement'} · {euro(t.montant,e.reglages.devise)}</Text>)}
      {!e.transactions.some(t=>t.abonnementId) && <Text style={{color:c.texteSecond}}>Aucun paiement.</Text>}</Carte>
      {formVisible && <ModaleAbonnement visible fermer={() => { setFormVisible(false); setEdit(null); }} init={edit} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  retour: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnAjout: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  icEch: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  ligneEch: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(128,128,128,0.2)' },
  miniBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 9 },
  actionsLigne: { flexDirection: 'row', gap: 8, marginTop: 10 },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
