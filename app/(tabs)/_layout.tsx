import { resolveIcon } from '../../lib/icons';
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Pressable, ScrollView, Image, useWindowDimensions } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Lucide from 'lucide-react-native';
import { useTheme } from '../../lib/ui';
import { useStore, useEtat } from '../../lib/store';
import { FormulaireTransaction } from '../../lib/formulaire';
import { ModaleVersement } from '../../lib/formulaires2';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function IconeOnglet({ nom, size, color }: { nom: string; size: number; color: string }) {
  const props={size,color:String(color)};
  switch(nom){
    case 'house':return <Lucide.House {...props}/>;
    case 'arrow-left-right':return <Lucide.ArrowLeftRight {...props}/>;
    case 'gauge':return <Lucide.Gauge {...props}/>;
    case 'piggy-bank':return <Lucide.PiggyBank {...props}/>;
    default:return <Lucide.FileChartColumnIncreasing {...props}/>;
  }
}

type TypeForm = 'depense' | 'revenu' | 'transfert';

export default function TabsLayout() {
  const c = useTheme();
  const e = useEtat();
  const {erreur,cloud,sync} = useStore();
  const {width,height}=useWindowDimensions();
  const desktop=width>=900;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState<TypeForm | null>(null);
  const [menu, setMenu] = useState(false);
  const [versement, setVersement] = useState(false);

  if (!e) return null;

  const actions: Array<{ cle: TypeForm | 'epargne'; label: string; sous: string; icone: string; couleur: string }> = [
    { cle: 'depense', label: 'Dépense', sous: 'Ajouter une dépense', icone: 'arrow-up-right', couleur: c.depense },
    { cle: 'revenu', label: 'Revenu', sous: 'Salaire, bourse, vente…', icone: 'arrow-down-left', couleur: c.revenu },
    { cle: 'transfert', label: 'Transfert', sous: 'Entre deux comptes', icone: 'arrow-left-right', couleur: c.epargne },
    { cle: 'epargne', label: 'Versement épargne', sous: 'Alimenter un objectif', icone: 'piggy-bank', couleur: '#5B3E96' },
  ];

  const liens: Array<{ href: any; label: string; icone: string }> = [
    { href: '/abonnements', label: 'Abonnements & charges fixes', icone: 'calendar-clock' },
    { href: '/statistiques', label: 'Statistiques', icone: 'bar-chart-3' },
    { href: '/comptes', label: 'Comptes & transferts', icone: 'wallet' },
    { href: '/categories', label: 'Catégories', icone: 'tags' },
    { href: '/dettes', label: 'Dettes & remboursements', icone: 'hand-coins' },
    { href: '/parametres', label: 'Paramètres & données', icone: 'settings' },
  ];

  const ouvrir = (cle: TypeForm | 'epargne') => {
    setMenu(false);
    if (cle === 'epargne') router.push('/epargne');
    else setForm(cle);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.fond }}>
      <View style={{minHeight:60,paddingTop:insets.top+8,paddingBottom:8,paddingHorizontal:16,backgroundColor:c.carte,borderBottomWidth:1,borderBottomColor:c.bordure,flexDirection:'row',alignItems:'center',gap:12}}>
        <Image source={require('../../assets/images/orveo-logo.webp')} style={{width:36,height:36}} resizeMode="contain" accessibilityLabel="Orvéo"/>
        <Text style={{color:c.texte,fontSize:21,fontWeight:'800',flex:1}}>Orvéo</Text>
        <TouchableOpacity onPress={()=>setMenu(true)} accessibilityLabel="Menu et ajout rapide" style={{padding:12,borderRadius:12,backgroundColor:c.entree}}><Lucide.Menu size={20} color={c.texte}/></TouchableOpacity>
        <TouchableOpacity onPress={()=>setMenu(true)} accessibilityLabel="Ajouter" style={{paddingHorizontal:14,paddingVertical:12,borderRadius:12,backgroundColor:c.primaire,flexDirection:'row',gap:6}}><Lucide.Plus size={20} color="#fff"/>{desktop&&<Text style={{color:'#fff',fontWeight:'700'}}>Ajouter</Text>}</TouchableOpacity>
      </View>
      {e.reglages.demoChargee && <Text style={{padding:8,textAlign:'center',color:c.texte,backgroundColor:c.primaireDoux}}>Démonstration · Quitter dans Paramètres</Text>}
      {cloud&&<Text style={{padding:5,color:c.texteSecond,textAlign:"center"}}>{cloud.email} · {sync}</Text>}
      {erreur&&<Text style={{padding:8,color:c.danger}}>{erreur}</Text>}
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarPosition: desktop ? "left" : "bottom",
          tabBarVariant: desktop ? "material" : "uikit",
          tabBarStyle: {
            backgroundColor: c.barreTab,
            borderTopColor: c.bordure,
            ...(desktop ? {width:220,minWidth:220,maxWidth:220} : {height: 66 + insets.bottom}),
            paddingBottom: insets.bottom,
            paddingTop: 6,
          },
          tabBarActiveTintColor: c.primaire,
          tabBarInactiveTintColor: c.texteSecond,
          tabBarLabelStyle: { fontSize: desktop ? 13 : 10, fontWeight: '600' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: ({ color, size }: { color: any; size: number }) => <IconeOnglet nom="house" size={size} color={String(color)} /> }} />
        <Tabs.Screen name="transactions" options={{ title: 'Transactions', tabBarIcon: ({ color, size }: { color: any; size: number }) => <IconeOnglet nom="arrow-left-right" size={size} color={String(color)} /> }} />
        <Tabs.Screen name="budgets" options={{ title: 'Budgets', tabBarIcon: ({ color, size }: { color: any; size: number }) => <IconeOnglet nom="gauge" size={size} color={String(color)} /> }} />
        <Tabs.Screen name="epargne" options={{ title: 'Épargne', tabBarIcon: ({ color, size }: { color: any; size: number }) => <IconeOnglet nom="piggy-bank" size={size} color={String(color)} /> }} />
        <Tabs.Screen name="rapports" options={{ title: 'Rapports', tabBarIcon: ({ color, size }: { color: any; size: number }) => <IconeOnglet nom="file-bar-chart" size={size} color={String(color)} /> }} />
      </Tabs>

      {/* Feuille d'ajout rapide */}
      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={st.voile} onPress={() => setMenu(false)}>
          <View />
        </Pressable>
        <ScrollView style={[st.feuille, { backgroundColor: c.carte, maxHeight: height*0.85 }]} contentContainerStyle={{paddingBottom:insets.bottom+16}}>
          <Text style={{ color: c.texte, fontSize: 16, fontWeight: '800', marginBottom: 12 }}>Ajout rapide</Text>
          <View style={{ flexDirection: 'row', flexWrap:'wrap', gap: 8, marginBottom: 16 }}>
            {actions.map((a) => {
              const I = resolveIcon(a.icone);
              return (
                <TouchableOpacity key={a.cle} style={[st.actionCarte, { borderColor: c.bordure }]} onPress={() => ouvrir(a.cle)}>
                  <View style={[st.actionIcone, { backgroundColor: a.couleur + '18' }]}>
                    <I size={18} color={a.couleur} />
                  </View>
                  <Text style={{ color: c.texte, fontWeight: '700', fontSize: 12, textAlign: 'center' }}>{a.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={{ color: c.texteSecond, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>MENUS</Text>
          {liens.map((l) => {
            const I = resolveIcon(l.icone);
            return (
              <TouchableOpacity
                key={l.href}
                style={[st.lien, { borderBottomColor: c.bordure }]}
                onPress={() => { setMenu(false); router.push(l.href as any); }}
              >
                <I size={17} color={c.primaire} />
                <Text style={{ color: c.texte, fontSize: 14, fontWeight: '500', flex: 1 }}>{l.label}</Text>
                <Lucide.ChevronRight size={16} color={c.texteSecond} />
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Modal>

      {form && <FormulaireTransaction visible fermer={() => setForm(null)} type={form} />}

    </View>
  );
}

const st = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  boutonMenu: {
    position: 'absolute',
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  voile: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  feuille: {
    position: 'absolute',
    left: 0, right: 0, bottom: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 10,
  },
  actionCarte: { flex: 1, minWidth:125, borderRadius: 12, borderWidth: 1, padding: 10, alignItems: 'center', gap: 6 },
  actionIcone: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  lien: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth },
});
