import { resolveIcon } from './icons';
import React from 'react';
import { KeyboardAvoidingView } from 'react-native';
import {
  View, Text, StyleSheet, TextInput, Pressable, ScrollView, Modal, TouchableOpacity, Platform,
} from 'react-native';
import * as Lucide from 'lucide-react-native';
import { useTheme, Palette } from './ui';
import type { Categorie } from './types';

export function Carte({ children, style }: { children: React.ReactNode; style?: any }) {
  const c = useTheme();
  return <View style={[st.carte, { backgroundColor: c.carte, borderColor: c.bordure }, style]}>{children}</View>;
}

export function TitreSection({ texte, action, onAction }: { texte: string; action?: string; onAction?: () => void }) {
  const c = useTheme();
  return (
    <View style={st.titreRow}>
      <Text style={[st.titreSection, { color: c.texte }]}>{texte}</Text>
      {action ? (
        <TouchableOpacity onPress={onAction} hitSlop={8}>
          <Text style={{ color: c.primaire, fontWeight: '600', fontSize: 13 }}>{action}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function Chip({
  label, actif, onPress, couleur,
}: { label: string; actif?: boolean; onPress?: () => void; couleur?: string }) {
  const c = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[st.chip, { borderColor: actif ? (couleur ?? c.primaire) : c.bordure, backgroundColor: actif ? (couleur ?? c.primaire) : 'transparent' }]}
    >
      <Text style={{ color: actif ? '#fff' : c.texteSecond, fontSize: 12, fontWeight: actif ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

export function Champ({
  label, value, onChange, placeholder, keyboardType, autoFocus,
}: {
  label: string; value: string; onChange: (s: string) => void; placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal'; autoFocus?: boolean;
}) {
  const c = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[st.label, { color: c.texteSecond }]}>{label}</Text>
      <TextInput
        style={[st.input, { backgroundColor: c.entree, color: c.texte, borderColor: c.bordure }]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.texteSecond}
        keyboardType={keyboardType === "decimal" ? "decimal-pad" : keyboardType}
        accessibilityLabel={label}
        autoFocus={autoFocus}
      />
    </View>
  );
}

export function SelectChamp<T extends string>({
  label, value, options, onChange,
}: { label: string; value: T; options: Array<{ valeur: T; label: string }>; onChange: (v: T) => void }) {
  const c = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[st.label, { color: c.texteSecond }]}>{label}</Text>
      <View style={st.selectRow}>
        {options.map((o) => (
          <Pressable
            key={o.valeur}
            onPress={() => onChange(o.valeur)}
            style={[st.selectOpt, { backgroundColor: value === o.valeur ? c.primaire : c.entree, borderColor: c.bordure }]}
          >
            <Text style={{ color: value === o.valeur ? '#fff' : c.texte, fontSize: 12, fontWeight: '600' }}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function SelecteurCategorie({
  categories, valeurId, onChange, type,
}: { categories: Categorie[]; valeurId: string | null | undefined; onChange: (id: string) => void; type: 'depense' | 'revenu' }) {
  const c = useTheme();
  const cats = categories.filter((x) => x.type === type);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={[st.label, { color: c.texteSecond }]}>Catégorie</Text>
      <View style={st.catGrid}>
        {cats.map((cat) => {
          const Icone = resolveIcon(cat.icone);
          const actif = valeurId === cat.id;
          return (
            <Pressable key={cat.id} onPress={() => onChange(cat.id)} style={[st.catCell, { borderColor: actif ? cat.couleur : c.bordure, backgroundColor: actif ? cat.couleur + '18' : c.carte }]}>
              <Icone size={16} color={cat.couleur} />
              <Text numberOfLines={1} style={{ fontSize: 10, color: c.texte, marginTop: 3 }}>{cat.nom}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Bouton({
  label, onPress, variante = 'primaire', desactive,
}: { label: string; onPress: () => void; variante?: 'primaire' | 'secondaire' | 'danger'; desactive?: boolean }) {
  const c = useTheme();
  const fond = variante === 'primaire' ? c.primaire : variante === 'danger' ? c.danger : c.entree;
  const couleur = variante === 'secondaire' ? c.texte : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={desactive}
      style={[st.bouton, { backgroundColor: fond, opacity: desactive ? 0.45 : 1 }]}
    >
      <Text style={{ color: couleur, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Modale({ visible, fermer, titre, children }: { visible: boolean; fermer: () => void; titre: string; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={fermer}>
      <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={[st.modaleFond, { backgroundColor: c.fond }]}>
        <View style={[st.modaleEntete, { borderColor: c.bordure }]}>
          <TouchableOpacity onPress={fermer} hitSlop={8}>
            <Lucide.X size={22} color={c.texte} />
          </TouchableOpacity>
          <Text style={[st.modaleTitre, { color: c.texte }]}>{titre}</Text>
          <View style={{ width: 22 }} />
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom:48, width:"100%", maxWidth:680, alignSelf:"center" }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Vide({ icone, titre, texte }: { icone: string; titre: string; texte?: string }) {
  const c = useTheme();
  const Icone = resolveIcon(icone);
  return (
    <View style={st.vide}>
      <View style={[st.videCercle, { backgroundColor: c.primaireDoux }]}>
        {React.createElement(Icone,{size:26,color:c.primaire})}
      </View>
      <Text style={[st.videTitre, { color: c.texte }]}>{titre}</Text>
      {texte ? <Text style={[st.videTexte, { color: c.texteSecond }]}>{texte}</Text> : null}
    </View>
  );
}

export function Progression({ pct, hauteur = 8, couleurs }: { pct: number; hauteur?: number; couleurs?: [string, string, string] }) {
  const c = useTheme();
  const [vert, orange, rouge] = couleurs ?? [c.ok, c.alerte, c.danger];
  const p = Math.max(0,Math.min(pct, 100));
  const couleur = pct >= 100 ? rouge : pct >= 80 ? orange : vert;
  return (
    <View style={[st.progFond, { height: hauteur, backgroundColor: c.entree }]}>
      <View style={{ height: hauteur, width: `${p}%`, backgroundColor: couleur, borderRadius: hauteur / 2 }} />
    </View>
  );
}

export function Row({
  gauche, titre, sousTitre, droite, montant, signe, couleurIcone, icone, onPress,
}: {
  gauche?: React.ReactNode; titre: string; sousTitre?: string; droite?: React.ReactNode;
  montant?: string; signe?: '+' | '-'; couleurIcone?: string; icone?: string; onPress?: () => void;
}) {
  const c = useTheme();
  const Icone = icone ? (resolveIcon(icone)) : null;
  const couleurMontant = signe === '+' ? c.revenu : signe === '-' ? c.depense : c.texte;
  return (
    <Pressable onPress={onPress} style={[st.row, { borderBottomColor: c.bordure }]}>
      {gauche ?? (Icone ? (
        <View style={[st.rowIcone, { backgroundColor: (couleurIcone ?? c.primaire) + '18' }]}>
          {React.createElement(Icone,{size:16,color:couleurIcone ?? c.primaire})}
        </View>
      ) : null)}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.texte, fontWeight: '600', fontSize: 14 }} numberOfLines={1}>{titre}</Text>
        {sousTitre ? <Text style={{ color: c.texteSecond, fontSize: 12, marginTop: 1 }} numberOfLines={1}>{sousTitre}</Text> : null}
      </View>
      {droite ?? (montant ? (
        <Text style={{ color: couleurMontant, fontWeight: '700', fontSize: 14 }}>{signe === '-' ? '−' : signe === '+' ? '+' : ''}{montant}</Text>
      ) : null)}
    </Pressable>
  );
}

export function Badge({ texte, couleur }: { texte: string; couleur: string }) {
  return (
    <View style={[st.badge, { backgroundColor: couleur + '20' }]}>
      <Text style={{ color: couleur, fontSize: 11, fontWeight: '700' }}>{texte}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  carte: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 12 },
  titreRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginTop: 4 },
  titreSection: { fontSize: 16, fontWeight: '700' },
  chip: { paddingHorizontal: 12, paddingVertical: 10, minHeight:44, justifyContent:"center", borderRadius: 999, borderWidth: 1, marginRight: 8 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: Platform.OS === 'ios' ? 12 : 9, fontSize: 15 },
  selectRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  selectOpt: { paddingHorizontal: 12, paddingVertical: 11, minHeight:44, justifyContent:"center", borderRadius: 10, borderWidth: 1 },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  catCell: { width: '23%', minWidth: 62, borderRadius: 10, borderWidth: 1, padding: 8, alignItems: 'center' },
  bouton: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  modaleFond: { flex: 1 },
  modaleEntete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1 },
  modaleTitre: { fontSize: 17, fontWeight: '700' },
  vide: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 },
  videCercle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  videTitre: { fontWeight: '700', fontSize: 15 },
  videTexte: { fontSize: 13, textAlign: 'center', marginTop: 4, lineHeight: 19 },
  progFond: { borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  rowIcone: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
});
