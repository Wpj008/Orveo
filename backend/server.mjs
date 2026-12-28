import express from 'express';
import pg from 'pg';
import {OAuth2Client} from 'google-auth-library';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
const app=express(), port=Number(process.env.PORT||3000);
const origin=process.env.APP_ORIGIN||'http://localhost:3000';
const secure=origin.startsWith('https://');
const configured=!!(process.env.DATABASE_URL&&process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET);
const pool=configured?new pg.Pool({connectionString:process.env.DATABASE_URL,max:5}):null;
const google=configured?new OAuth2Client(process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET,origin+'/auth/google/callback'):null;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
const random=()=>randomBytes(32).toString('base64url');
const hash=s=>createHash('sha256').update(s).digest('hex');
const cookie=(req,name)=>req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
const opts={httpOnly:true,secure,sameSite:'lax',path:'/'};
app.disable('x-powered-by');
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'});if(secure)res.set('Strict-Transport-Security','max-age=31536000');if(req.path.startsWith('/api/')||req.path.startsWith('/auth/'))res.set('Cache-Control','no-store');next()});
app.use(express.json({limit:'5mb'}));
app.use('/api',(req,res,next)=>{if(!['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin&&!(req.path==='/native/google'&&!req.headers.origin)&&!(!req.headers.origin&&req.headers.authorization?.startsWith('Bearer ')))return res.status(403).json({error:'Origine refusée'});next()});
const requireConfig=(req,res,next)=>configured?next():res.status(503).json({error:'Connexion Google et Neon non configurés'});
const session=async(req,res,next)=>{
  if(!pool)return res.status(503).json({error:'Backend non configuré'});
  const token=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):cookie(req,'orveo_session');if(!token)return res.status(401).json({error:'Connexion requise'});
  const r=await pool.query('SELECT u.id,u.email,u.name,u.picture FROM orveo_sessions s JOIN orveo_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()',[hash(token)]);
  if(!r.rowCount)return res.status(401).json({error:'Session expirée'});
  req.user=r.rows[0];req.sessionHash=hash(token);next();
};
app.get('/api/config',(_req,res)=>res.json({google:configured}));
app.get('/auth/google',requireConfig,(req,res)=>{
 const state=random(),verifier=random();
 res.cookie('orveo_oauth',state+'.'+verifier,{...opts,maxAge:600000});
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');
 for(const [k,v] of Object.entries({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:origin+'/auth/google/callback',response_type:'code',scope:'openid email profile',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}))u.searchParams.set(k,v);
 res.redirect(u.href);
});
app.get('/auth/google/callback',requireConfig,async(req,res)=>{
  const raw=cookie(req,'orveo_oauth');res.clearCookie('orveo_oauth',opts);
  try{
    if(!raw||typeof req.query.state!=='string'||typeof req.query.code!=='string')throw Error('OAuth');
    const [state,verifier]=raw.split('.');const a=Buffer.from(state),b=Buffer.from(req.query.state);
    if(a.length!==b.length||!timingSafeEqual(a,b))throw Error('state');
    const {tokens}=await google.getToken({code:req.query.code,codeVerifier:verifier,redirect_uri:origin+'/auth/google/callback'});
    if(!tokens.id_token)throw Error('token');
    const ticket=await google.verifyIdToken({idToken:tokens.id_token,audience:process.env.GOOGLE_CLIENT_ID});
    const p=ticket.getPayload();if(!p?.sub||!p.email||!p.email_verified)throw Error('identity');
    await pool.query('INSERT INTO orveo_users(id,email,name,picture) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,picture=excluded.picture',[p.sub,p.email,p.name||p.email,p.picture||null]);
    const token=random();await pool.query("DELETE FROM orveo_sessions WHERE expires_at<now()");
    await pool.query("INSERT INTO orveo_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(token),p.sub]);
    res.cookie('orveo_session',token,{...opts,maxAge:30*86400000});res.redirect('/connexion');
  }catch{res.redirect('/connexion?erreur=oauth')}
});
app.post('/api/native/google',requireConfig,async(req,res)=>{
  try{
    if(!secure||typeof req.body?.idToken!=='string'||req.body.idToken.length>10000)return res.status(400).json({error:'Connexion native HTTPS requise'});
    const ticket=await google.verifyIdToken({idToken:req.body.idToken,audience:process.env.GOOGLE_CLIENT_ID});
    const p=ticket.getPayload();if(!p?.sub||!p.email||!p.email_verified)return res.status(401).json({error:'Identité non vérifiée'});
    await pool.query('INSERT INTO orveo_users(id,email,name,picture) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,picture=excluded.picture',[p.sub,p.email,p.name||p.email,p.picture||null]);
    const token=random();await pool.query("INSERT INTO orveo_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[hash(token),p.sub]);
    res.json({token});
  }catch{res.status(401).json({error:'Connexion Google refusée'})}
});
app.get('/api/me',session,(req,res)=>res.json(req.user));
app.post('/api/logout',session,async(req,res)=>{await pool.query('DELETE FROM orveo_sessions WHERE token_hash=$1',[req.sessionHash]);res.clearCookie('orveo_session',opts);res.json({ok:true})});
async function ownerQuery(id,sql,args){
 const client=await pool.connect();try{await client.query('BEGIN');await client.query("SELECT set_config('orveo.user_id',$1,true)",[id]);const r=await client.query(sql,args);await client.query('COMMIT');return r}
 catch(err){await client.query('ROLLBACK');throw err}finally{client.release()}
}
app.get('/api/snapshot',session,async(req,res)=>{
 const r=await ownerQuery(req.user.id,'SELECT revision::text,data,updated_at FROM orveo_snapshots WHERE user_id=$1',[req.user.id]);res.json(r.rows[0]??{revision:'0',data:null});
});
const collections=['comptes','categories','transactions','budgets','abonnements','objectifs','mouvements','dettes','remboursements'];
function valid(data){
 if(!data||typeof data!=='object'||data.version!==2||!data.reglages||data.reglages.demoChargee||data.reglages.pinCode)return false;
 return collections.every(key=>Array.isArray(data[key])&&data[key].length<=50000&&data[key].every(x=>x&&typeof x.id==='string'&&['montant','montantTotal','montantCible','soldeInitial'].every(k=>x[k]===undefined||typeof x[k]==='number'&&Number.isFinite(x[k])&&Math.abs(x[k])<=1e10))&&new Set(data[key].map(x=>x.id)).size===data[key].length)
}
app.put('/api/snapshot',session,async(req,res)=>{
 const {revision,data}=req.body??{};
 if(typeof revision!=='string'||!/^\d{1,15}$/.test(revision)||!valid(data))return res.status(400).json({error:'Sauvegarde invalide'});
 const r=revision==='0'?await ownerQuery(req.user.id,'INSERT INTO orveo_snapshots(user_id,data) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING revision::text',[req.user.id,data]):await ownerQuery(req.user.id,'UPDATE orveo_snapshots SET data=$2,revision=revision+1,updated_at=now() WHERE user_id=$1 AND revision=$3 RETURNING revision::text',[req.user.id,data,revision]);
 if(!r.rowCount)return res.status(409).json({error:'Conflit de révision : une autre modification existe.'});res.json(r.rows[0]);
});
app.delete('/api/account',session,async(req,res)=>{if(req.body?.confirmation!=='SUPPRIMER')return res.status(400).json({error:'Confirmation requise'});await ownerQuery(req.user.id,'DELETE FROM orveo_snapshots WHERE user_id=$1',[req.user.id]);await pool.query('DELETE FROM orveo_users WHERE id=$1',[req.user.id]);res.clearCookie('orveo_session',opts);res.json({ok:true})});
app.use('/api',(_req,res)=>res.status(404).json({error:'Route inconnue'}));app.use('/auth',(_req,res)=>res.sendStatus(404));
app.use(express.static(root,{setHeaders:(res,file)=>{if(file.endsWith('sw.js')||file.endsWith('index.html'))res.set('Cache-Control','no-cache')}}));
app.get(/.*/,(_req,res)=>fs.existsSync(path.join(root,'index.html'))?res.sendFile(path.join(root,'index.html')):res.status(503).send('Exécutez npm run build:web à la racine.'));
app.use((err,req,res,next)=>{if(res.headersSent)return next(err);res.status(500).json({error:'Erreur serveur. Réessayez.'})});
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  app.listen(port, () => {
    console.log('Orvéo démarré sur le port ' + port);
  });
}

export default app;