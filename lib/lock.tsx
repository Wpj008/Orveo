import React,{useEffect,useRef,useState} from 'react';
import {Platform,AppState,View,Text,TextInput,Pressable} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
const KEY='orveo.lock.v1';
type LockData={salt:string;hash:string;biometrie:boolean};
const lire=async():Promise<LockData|null>=>Platform.OS==='web'?null:JSON.parse(await SecureStore.getItemAsync(KEY)??'null');
const digest=(salt:string,pin:string)=>Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256,salt+pin);
export async function configLock(pin:string,ancien:string,bio:boolean,desactiver=false){
 if(Platform.OS==='web')throw Error('Le verrou natif est indisponible dans le navigateur.');
 const current=await lire();
 if(current&&await digest(current.salt,ancien)!==current.hash)throw Error('Code actuel incorrect.');
 if(desactiver){await SecureStore.deleteItemAsync(KEY);return}
 if(!/^\d{6}$/.test(pin))throw Error('Utilisez six chiffres.');
 const salt=Crypto.randomUUID(),hash=await digest(salt,pin);
 if(bio&&(!(await LocalAuthentication.hasHardwareAsync())||!(await LocalAuthentication.isEnrolledAsync())))throw Error('Biométrie non disponible ou non configurée.');
 await SecureStore.setItemAsync(KEY,JSON.stringify({salt,hash,biometrie:bio}),{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
}
export function LockGate({children}:{children:React.ReactNode}){
 const [lock,setLock]=useState<LockData|null>(null),[loaded,setLoaded]=useState(false),[locked,setLocked]=useState(false),[pin,setPin]=useState(''),[error,setError]=useState('');
 const attempts=useRef(0);const until=useRef(0);
 useEffect(()=>{
  let alive=true;
  const check=async()=>{try{const data=await lire();if(alive){setLock(data);setLocked(!!data);setLoaded(true)}}catch{if(alive){setError('Impossible de lire le verrou. Réessayez en rouvrant l’application.');setLoaded(true);setLocked(true)}}};
  void check();const sub=AppState.addEventListener('change',state=>{if(state==='active')void check()});
  return()=>{alive=false;sub.remove()};
 },[]);
 const valid=async()=>{if(!lock)return;if(Date.now()<until.current){setError('Patientez avant de réessayer.');return}
 if(await digest(lock.salt,pin)===lock.hash){setLocked(false);setPin('');setError('');attempts.current=0}else{attempts.current++;if(attempts.current>=5){until.current=Date.now()+30000;attempts.current=0}setError('Code incorrect.');setPin('')}};
 if(!loaded)return <View style={{flex:1,justifyContent:'center',alignItems:'center'}}><Text>Chargement…</Text></View>;
 if(!locked)return <>{children}</>;
 return <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,backgroundColor:'#F3F6F3',gap:12}}>
 <Text style={{fontWeight:'800',fontSize:28,color:'#133b2d'}}>Orvéo</Text><Text>Déverrouillez votre espace</Text>
 <TextInput value={pin} onChangeText={v=>setPin(v.replace(/\D/g,'').slice(0,6))} secureTextEntry keyboardType="number-pad" accessibilityLabel="Code PIN" placeholder="••••••" style={{width:200,borderWidth:1,borderRadius:12,padding:14,textAlign:'center'}}/>
 <Pressable onPress={()=>void valid()} style={{backgroundColor:'#1f6f54',borderRadius:10,padding:15}}><Text style={{color:'#fff'}}>Déverrouiller</Text></Pressable>
 {lock?.biometrie&&<Pressable onPress={async()=>{const r=await LocalAuthentication.authenticateAsync({promptMessage:'Déverrouiller Orvéo',disableDeviceFallback:true});if(r.success){setLocked(false);setError('')}}}><Text style={{color:'#1f6f54'}}>Utiliser la biométrie</Text></Pressable>}
 {error&&<Text style={{color:'#b23535'}}>{error}</Text>}
 </View>
}
