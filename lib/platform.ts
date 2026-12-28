import { Alert, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
export function message(titre: string, texte: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.alert(titre+'\n'+texte);
  else Alert.alert(titre, texte);
}
export function confirmer(titre: string, texte: string, action: () => void) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') { if (window.confirm(titre+'\n'+texte)) action(); }
  else Alert.alert(titre,texte,[{text:'Annuler',style:'cancel'},{text:'Confirmer',style:'destructive',onPress:action}]);
}
export async function exporterFichier(nom: string, texte: string, mime: string) {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const url = URL.createObjectURL(new Blob([texte],{type:mime}));
    const a = document.createElement('a'); a.href=url; a.download=nom; a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  } else {
    if (!FileSystem.cacheDirectory || !(await Sharing.isAvailableAsync())) throw Error('Partage indisponible sur cet appareil.');
    const uri = FileSystem.cacheDirectory + nom;
    await FileSystem.writeAsStringAsync(uri, texte, {encoding:FileSystem.EncodingType.UTF8});
    await Sharing.shareAsync(uri,{mimeType:mime,dialogTitle:nom});
  }
}
