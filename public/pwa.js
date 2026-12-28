(() => {
  let install;
  const standalone=()=>matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;refresh()});
  window.addEventListener('appinstalled',()=>{install=null;refresh()});
  function refresh(){
    const b=document.getElementById('install-action'),status=document.getElementById('install-status');
    if(!b||!status)return;
    const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)|| (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    status.textContent=standalone()?'Orvéo est déjà installé.':install?'Votre navigateur peut installer Orvéo.':ios?'Sur Safari : Partager → Sur l’écran d’accueil → Ajouter.':'Sur Chrome ou Edge, ouvrez le menu puis choisissez Installer Orvéo ou Ajouter à l’écran d’accueil, si disponible.';
    b.hidden=standalone()||!install;
    b.onclick=async()=>{if(!install)return;await install.prompt();const result=await install.userChoice;install=null;refresh();if(result.outcome==='dismissed')status.textContent='Installation annulée. Vous pouvez continuer dans le navigateur.'};
  }
  window.addEventListener('DOMContentLoaded',refresh);
  if('serviceWorker' in navigator&&window.isSecureContext){
    navigator.serviceWorker.register('/sw.js').then(reg=>{
      const announce=()=>{
        if(!reg.waiting||!navigator.serviceWorker.controller)return;
        if(document.getElementById('pwa-update'))return;
        const b=document.createElement('button');b.id='pwa-update';b.textContent='Nouvelle version · Actualiser';b.style.cssText='position:fixed;top:8px;right:8px;z-index:9999;background:#123d32;color:white;padding:12px;border:0;border-radius:8px';
        b.onclick=()=>{reg.waiting.postMessage({type:'SKIP_WAITING'})};document.body.appendChild(b);
      };
      announce();reg.addEventListener('updatefound',()=>{reg.installing?.addEventListener('statechange',announce)});
      let refreshing=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(refreshing)return;refreshing=true;location.reload()});
    }).catch(()=>{});
  }
})();
