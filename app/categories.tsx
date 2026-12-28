import { message, confirmer } from '../lib/platform';
import { resolveIcon } from '../lib/icons';
import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEtat, useStore } from '../lib/store';
import { useTheme } from '../lib/ui';
import { Carte, TitreSection } from '../lib/components';
import { ModaleCategorie } from '../lib/formulaires2';

export default function CategoriesEcran() {
  const e = useEtat();
  const c = useTheme();
  const router = useRouter();
  const { maj } = useStore();
  const [formVisible, setFormVisible] = useState(false);

  if (!e) return <View style={st.chargement}><ActivityIndicator color={c.primaire} /></View>;

  const supprimer = (id: string) => {
    if(e.transactions.some(t=>t.categorieId===id)||e.budgets.some(t=>t.categorieId===id)||e.abonnements.some(t=>t.categorieId===id)) return message('Catégorie utilisée','Conservez cette catégorie pour préserver votre historique.');
    confirmer('Supprimer la catégorie','Confirmer la suppression ?',()=>maj((b) => ({ ...b, categories: b.categories.filter((x) => x.id !== id) })));
  };

  const gride = (type: 'depense' | 'revenu', titre: string) => (
    <>
      <TitreSection texte={titre} />
      <View style={st.grille}>
        {e.categories.filter((x) => x.type === type).map((cat) => {
          const I = resolveIcon(cat.icone);
          return (
            <View key={cat.id} style={[st.carteCat, { backgroundColor: c.carte, borderColor: c.bordure }]}>
              <View style={[st.icCat, { backgroundColor: cat.couleur + '18' }]}>
                <I size={16} color={cat.couleur} />
              </View>
              <Text style={{ color: c.texte, fontSize: 12, fontWeight: '600', flex: 1 }} numberOfLines={1}>{cat.nom}</Text>
              {cat.personnalisee ? (
                <TouchableOpacity onPress={() => supprimer(cat.id)} hitSlop={6}>
                  <Lucide.Trash2 size={14} color={c.danger} />
                </TouchableOpacity>
              ) : (
                <Text style={{ color: c.texteSecond, fontSize: 10 }}>défaut</Text>
              )}
            </View>
          );
        })}
      </View>
    </>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.fond }} contentContainerStyle={st.conteneur}>
      <View style={st.entete}>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.carte, borderColor: c.bordure }]} onPress={() => router.back()}>
          <Lucide.ChevronLeft size={20} color={c.texte} />
        </TouchableOpacity>
        <Text style={{ color: c.texte, fontSize: 20, fontWeight: '800', flex: 1 }}>Catégories</Text>
        <TouchableOpacity style={[st.retour, { backgroundColor: c.primaire, borderColor: c.primaire }]} onPress={() => setFormVisible(true)}>
          <Lucide.Plus size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      {gride('depense', 'Catégories de dépenses')}
      {gride('revenu', 'Catégories de revenus')}

      {formVisible && <ModaleCategorie visible={formVisible} fermer={() => setFormVisible(false)} />}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  conteneur: { width: '100%', maxWidth: 1050, alignSelf: 'center', padding: 16, paddingBottom: 100 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  retour: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  carteCat: { width: '47.5%', borderRadius: 12, borderWidth: 1, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  icCat: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  chargement: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
