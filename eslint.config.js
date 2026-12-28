const {defineConfig}=require('eslint/config');
const expoConfig=require('eslint-config-expo/flat');
module.exports=defineConfig([...expoConfig,{ignores:['dist/**','website/**','backend/**','node_modules/**','scripts/**'],rules:{'@typescript-eslint/no-unused-vars':'warn','react-hooks/exhaustive-deps':'warn'}}]);
