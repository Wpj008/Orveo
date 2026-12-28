const base=require('./app.json').expo;
module.exports=()=> {
 const iosScheme=process.env.ORVEO_GOOGLE_IOS_URL_SCHEME;
 return {...base,plugins:[...base.plugins, ...(iosScheme ? [['@react-native-google-signin/google-signin',{iosUrlScheme:iosScheme}]] : []), ['expo-local-authentication',{faceIDPermission:'Autoriser Orvéo à déverrouiller votre espace.'}], ['expo-image-picker',{photosPermission:'Sélectionner un justificatif pour une transaction.'}], 'expo-notifications']};
};
