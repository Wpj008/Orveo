import { Platform } from 'react-native';
import Constants,{ExecutionEnvironment} from 'expo-constants';
import type { Etat } from './types';
export type Utilisateur = {id:string;email:string;name:string;picture?:string};
export type Snapshot = {revision:string;data:Etat|null;updated_at?:string};
export class CloudError extends Error {constructor(public status:number,message:string){super(message)}}
const CLE='orveo.native.session';
const origin=process.env.EXPO_PUBLIC_API_ORIGIN?.replace(/\/$/,'')??'';
export const nativeGoogleDisponible=()=>Platform.OS!=='web'&&Constants.executionEnvironment!==ExecutionEnvironment.StoreClient&&!!origin&&origin.startsWith('https://')&&!!process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
async function tokenNatif(){
 if(Platform.OS==='web')return null;
 const SecureStore=await import('expo-secure-store');return SecureStore.getItemAsync(CLE);
}
export async function api<T>(url:string,options:RequestInit={}):Promise<T>{
  if(Platform.OS!=='web'&&!origin.startsWith('https://'))throw new Error('Serveur natif HTTPS non configuré.');
  const native=Platform.OS!=='web', token=native?await tokenNatif():null;
  const r=await fetch((native?origin:'')+url,{...options,credentials:native?'omit':'same-origin',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...options.headers}});
  const body=await r.json().catch(()=>({error:'Backend non disponible'}));
  if(!r.ok)throw new CloudError(r.status,body.error??'Erreur réseau');
  if(native&&(url==='/api/logout'||url==='/api/account')){const SecureStore=await import('expo-secure-store');await SecureStore.deleteItemAsync(CLE);}
  return body as T;
}
export async function connexionNative():Promise<void>{
 if(!nativeGoogleDisponible())throw Error('Google exige un development build et une configuration HTTPS.');
 const {GoogleSignin,isSuccessResponse}=await import('@react-native-google-signin/google-signin');
 GoogleSignin.configure({webClientId:process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,iosClientId:process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID});
 if(Platform.OS==='android')await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog:true});
 const result=await GoogleSignin.signIn();
 if(!isSuccessResponse(result)||!result.data.idToken)throw Error('Connexion annulée ou jeton absent.');
 const response=await api<{token:string}>('/api/native/google',{method:'POST',body:JSON.stringify({idToken:result.data.idToken})});
 const SecureStore=await import('expo-secure-store');await SecureStore.setItemAsync(CLE,response.token,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
}
