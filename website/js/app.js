import {firebaseConfig} from "./firebase-config.js";
import {downloadSoftware,sha256} from "./download.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,GoogleAuthProvider,GithubAuthProvider,signInWithPopup,signOut,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,sendSignInLinkToEmail,isSignInWithEmailLink,signInWithEmailLink,updateProfile} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,collection,doc,getDoc,getDocs,setDoc,updateDoc,query,where,serverTimestamp,deleteField} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const view=h=>{$("#app").innerHTML=h;window.scrollTo(0,0)};
const toast=m=>{if(!m)return;const t=document.createElement("div");t.className="toast";t.textContent=m;document.body.append(t);setTimeout(()=>t.remove(),5000)};
const fsize=n=>n>=1048576?(n/1048576).toFixed(1)+" Mo":Math.max(1,Math.round(n/1024))+" Ko";
const fdate=t=>t&&t.toDate?t.toDate().toLocaleDateString("fr-FR"):"";
const ST={pending:"En attente",published:"Acceptée",rejected:"Refusée",unpublished:"Dépubliée"};
const LICENSES=["MIT","Apache-2.0","GPL-3.0","GPL-2.0","LGPL-3.0","AGPL-3.0","BSD-3-Clause","BSD-2-Clause","MPL-2.0","ISC","EPL-2.0","Unlicense","CC0-1.0","Autre licence OSI"];
const SYSTEMS=["Windows","macOS","Linux","Android","iOS","Multi-plateforme"];

if(["apiKey","authDomain","projectId","appId"].some(k=>!firebaseConfig[k]||String(firebaseConfig[k]).startsWith("REMPLACER"))){
  view(`<div class="card"><h2>Configuration Firebase manquante</h2><p>Renseignez <code>website/js/firebase-config.js</code> avec la configuration Web de votre projet Firebase (voir documentation/02-configuration-firebase.md).</p></div>`);
  throw new Error("firebase-config.js non renseigné");
}
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getFirestore(app);
let me=null,cache=null,cfg={categories:["Autre"],max_file_mb:100,max_logo_mb:2,allowed_ext:["zip","exe","msi","deb","dmg","appimage"],rules:""};
const F={q:"",cat:"",sys:"",lic:"",sort:"recent"};

async function loadCfg(){try{const s=await getDoc(doc(db,"settings","general"));if(s.exists())cfg={...cfg,...s.data()}}catch(e){console.warn(e)}}
async function published(){if(!cache){const s=await getDocs(query(collection(db,"softwares"),where("status","==","published")));cache=s.docs.map(d=>({id:d.id,...d.data()}))}return cache}

/* ---------- connexion ---------- */
async function login(p){try{await signInWithPopup(auth,p)}catch(e){
  toast(e.code==="auth/popup-closed-by-user"||e.code==="auth/cancelled-popup-request"?"":
  e.code==="auth/account-exists-with-different-credential"?"Un compte existe déjà avec cette adresse e-mail via l'autre fournisseur. Connectez-vous avec celui-ci.":
  e.code==="auth/user-disabled"?"Ce compte est suspendu.":"Connexion impossible : "+e.message)}}
function renderNav(){
  $("#nav").innerHTML=me?`<a href="#/publish">Publier</a><a href="#/mine">Mes logiciels</a><button class="btn ghost" id="out">Déconnexion</button>`
   :`<span class="lbl">Connexion</span><button class="btn" id="ig">Google</button><button class="btn ghost" id="ih">GitHub</button><a class="btn ghost" href="#/login">E-mail</a>`;
  if(me)$("#out").onclick=()=>signOut(auth);else{$("#ig").onclick=()=>login(new GoogleAuthProvider());$("#ih").onclick=()=>login(new GithubAuthProvider())}
}
if(isSignInWithEmailLink(auth,location.href)){
  let em=localStorage.getItem("softnest_email_link")||prompt("Confirmez votre adresse e-mail pour finaliser la connexion :");
  if(em){
    signInWithEmailLink(auth,em.trim(),location.href).then(()=>{
      localStorage.removeItem("softnest_email_link");
      history.replaceState(null,"",location.pathname+location.hash);
      toast("Connexion réussie.");
    }).catch(e=>toast("Lien invalide ou expiré : "+e.message));
  }
}
function loginPage(){
  if(me){location.hash="#/";return}
  view(`<div class="card form" style="max-width:440px;margin:auto">
    <h1>Connexion par e-mail</h1>
    <form id="le" class="form">
      <label>Adresse e-mail<input type="email" name="email" required autocomplete="email"></label>
      <label>Mot de passe<input type="password" name="pass" minlength="6" autocomplete="current-password"></label>
      <label>Nom d'affichage (uniquement pour créer un compte)<input name="name" maxlength="60" placeholder="Optionnel"></label>
      <div class="row">
        <button class="btn" type="submit" id="b-in">Se connecter</button>
        <button class="btn ghost" type="button" id="b-up">Créer un compte</button>
      </div>
      <div class="row">
        <button class="btn ghost" type="button" id="b-link">Recevoir un lien sans mot de passe</button>
        <button class="btn ghost" type="button" id="b-rst">Mot de passe oublié</button>
      </div>
    </form>
  </div>`);
  const f=$("#le");
  const get=()=>({email:f.email.value.trim(),pass:f.pass.value,name:f.name.value.trim()});
  f.onsubmit=async e=>{
    e.preventDefault();const {email,pass}=get();
    if(!pass){toast("Saisissez votre mot de passe ou utilisez le lien sans mot de passe.");return}
    try{
      const c=await signInWithEmailAndPassword(auth,email,pass);
      if(!c.user.emailVerified)toast("Pensez à vérifier votre adresse e-mail (lien envoyé dans votre boîte mail).");
      location.hash="#/";
    }catch(err){toast(err.code==="auth/invalid-credential"?"E-mail ou mot de passe incorrect.":err.code==="auth/user-disabled"?"Ce compte est suspendu.":"Connexion impossible : "+err.message)}
  };
  $("#b-up").onclick=async()=>{
    const {email,pass,name}=get();
    if(!email||pass.length<6){toast("Entrez un e-mail valide et un mot de passe d'au moins 6 caractères.");return}
    try{
      const c=await createUserWithEmailAndPassword(auth,email,pass);
      if(name)await updateProfile(c.user,{displayName:name});
      await sendEmailVerification(c.user);
      toast("Compte créé ! Un e-mail de vérification vient d'être envoyé.");
      location.hash="#/";
    }catch(err){toast(err.code==="auth/email-already-in-use"?"Un compte existe déjà avec cet e-mail.":"Inscription impossible : "+err.message)}
  };
  $("#b-link").onclick=async()=>{
    const {email}=get();
    if(!email){toast("Entrez d'abord votre adresse e-mail.");return}
    try{
      await sendSignInLinkToEmail(auth,email,{url:location.origin+location.pathname,handleCodeInApp:true});
      localStorage.setItem("softnest_email_link",email);
      toast("Lien de connexion envoyé par e-mail !");
    }catch(err){toast("Envoi impossible : "+err.message)}
  };
  $("#b-rst").onclick=async()=>{
    const {email}=get();
    if(!email){toast("Entrez d'abord votre adresse e-mail.");return}
    try{await sendPasswordResetEmail(auth,email);toast("E-mail de réinitialisation envoyé.")}
    catch(err){toast("Erreur : "+err.message)}
  };
}
onAuthStateChanged(auth,async u=>{
  me=u;
  if(u){try{
    const r=doc(db,"users",u.uid),s=await getDoc(r),b={displayName:u.displayName||"",email:u.email||"",photoURL:u.photoURL||"",lastLogin:serverTimestamp()};
    if(s.exists()){if(s.data().suspended){await signOut(auth);toast("Ce compte est suspendu.");return}await updateDoc(r,b)}
    else await setDoc(r,{...b,createdAt:serverTimestamp()});
  }catch(e){console.error(e)}}
  renderNav();route();
});

/* ---------- catalogue ---------- */
const logo=(x,c="")=>x.logo_url?`<img class="logo ${c}" src="${esc(x.logo_url)}" alt="" loading="lazy">`:`<div class="logo ${c}">${esc((x.name||"?")[0].toUpperCase())}</div>`;
const card=x=>`<a class="card sw" href="#/software/${x.id}"><div class="h">${logo(x)}<div><h3>${esc(x.name)}</h3><div class="dev">${esc(x.developer_name)}</div></div></div>
<p>${esc(x.description)}</p><div class="tags"><span class="tag">${esc(x.category)}</span><span class="tag">v${esc(x.version)}</span><span class="tag">${esc(x.license)}</span></div>
<div class="meta"><span>${esc((x.systems||[]).join(", "))}</span><span>${x.downloads||0} téléchargement(s)</span></div></a>`;
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function list(){
  const q=norm(F.q);
  const a=cache.filter(x=>(!F.cat||x.category===F.cat)&&(!F.sys||(x.systems||[]).includes(F.sys))&&(!F.lic||x.license===F.lic)&&(!q||norm([x.name,x.description,x.developer_name,x.category].join(" ")).includes(q)));
  a.sort(F.sort==="popular"?(x,y)=>(y.downloads||0)-(x.downloads||0):F.sort==="name"?(x,y)=>x.name.localeCompare(y.name):(x,y)=>((y.published_at&&y.published_at.seconds)||0)-((x.published_at&&x.published_at.seconds)||0));
  $("#list").innerHTML=a.length?a.map(card).join(""):`<p class="muted">Aucun logiciel ne correspond à votre recherche.</p>`;
  $("#count").textContent=a.length+" logiciel(s)";
}
const opts=(arr,v,all)=>`<option value="">${all}</option>`+arr.map(o=>`<option ${o===v?"selected":""}>${esc(o)}</option>`).join("");
async function home(){
  view(`<section class="hero"><h1>Logiciels open source à télécharger directement</h1><p>Recherchez, découvrez et téléchargez des logiciels libres publiés par la communauté.</p></section>
  <div class="filters"><select id="fc" aria-label="Catégorie">${opts(cfg.categories,F.cat,"Toutes les catégories")}</select>
  <select id="fs" aria-label="Système">${opts(SYSTEMS,F.sys,"Tous les systèmes")}</select>
  <select id="fl" aria-label="Licence">${opts(LICENSES,F.lic,"Toutes les licences")}</select>
  <select id="fo" aria-label="Tri"><option value="recent">Plus récents</option><option value="popular" ${F.sort==="popular"?"selected":""}>Plus téléchargés</option><option value="name" ${F.sort==="name"?"selected":""}>Nom (A-Z)</option></select>
  <span id="count" class="muted" style="align-self:center"></span></div><div id="list" class="grid"><p class="muted">Chargement...</p></div>`);
  await published();
  for(const [i,k] of [["fc","cat"],["fs","sys"],["fl","lic"],["fo","sort"]])$("#"+i).onchange=e=>{F[k]=e.target.value;list()};
  list();
}
async function detail(id){
  const s=await getDoc(doc(db,"softwares",id));
  if(!s.exists())throw Object.assign(new Error("Logiciel introuvable."),{code:"nf"});
  const x=s.data(),pub=x.status==="published";
  view(`${pub?"":`<p><span class="st ${x.status}">${ST[x.status]}</span> Seul vous pouvez voir cette page.</p>`}
  <div class="det"><div class="card"><div class="item">${logo(x,"xl")}<div class="grow"><h1>${esc(x.name)}</h1><div class="muted">par ${esc(x.developer_name)}</div></div></div>
  <h3>Description</h3><div class="desc">${esc(x.description)}</div>${x.extra?`<h3>Informations complémentaires</h3><div class="desc">${esc(x.extra)}</div>`:""}</div>
  <aside class="card">${pub?`<a class="btn big" style="display:block;text-align:center" href="#/download/${id}">Télécharger</a><p class="muted center" style="margin:6px 0 14px">${esc(x.file_name)} - ${fsize(x.file_size)}</p>`:""}
  <table class="kv"><tr><td>Catégorie</td><td>${esc(x.category)}</td></tr><tr><td>Version</td><td>${esc(x.version)}</td></tr><tr><td>Licence</td><td>${esc(x.license)}</td></tr>
  <tr><td>Systèmes</td><td>${esc((x.systems||[]).join(", "))}</td></tr><tr><td>Développeur</td><td>${esc(x.developer_name)}</td></tr>
  <tr><td>Téléchargements</td><td>${x.downloads||0}</td></tr><tr><td>Publié le</td><td>${fdate(x.published_at)}</td></tr></table></aside></div>`);
}
function download(id){
  view(`<div class="card" style="max-width:560px;margin:auto"><h2>Téléchargement</h2><p id="ds">Vérification...</p><p><a href="#/software/${esc(id)}">Retour à la fiche</a></p></div>`);
  downloadSoftware(db,id,(m,err)=>{const e=$("#ds");if(e){e.textContent=m;e.style.color=err?"#b91c1c":""}});
}

/* ---------- publication ---------- */
const formHtml=(x={})=>`<form id="f" class="card form"><label>Nom du logiciel<input name="name" required maxlength="80" value="${esc(x.name)}"></label>
<label>Description<textarea name="description" required rows="6" maxlength="5000">${esc(x.description)}</textarea></label>
<div class="row"><label>Catégorie<select name="category" required>${cfg.categories.map(c=>`<option ${x.category===c?"selected":""}>${esc(c)}</option>`).join("")}</select></label>
<label>Version<input name="version" required maxlength="30" value="${esc(x.version)}"></label>
<label>Licence open source<select name="license" required>${LICENSES.map(l=>`<option ${x.license===l?"selected":""}>${l}</option>`).join("")}</select></label></div>
<fieldset><legend>Systèmes compatibles</legend>${SYSTEMS.map(s=>`<label class="chk"><input type="checkbox" name="systems" value="${s}" ${(x.systems||[]).includes(s)?"checked":""}> ${s}</label>`).join("")}</fieldset>
${x.id?"":`<label>Logo ou image (PNG, JPG, WebP ou GIF, ${cfg.max_logo_mb} Mo max)<input type="file" name="logo" accept="image/png,image/jpeg,image/webp,image/gif" required></label>
<label>Fichier d'installation (${cfg.allowed_ext.map(e=>"."+e).join(" ")}, ${cfg.max_file_mb} Mo max)<input type="file" name="file" required></label>`}
<label>Informations complémentaires<textarea name="extra" rows="3" maxlength="2000">${esc(x.extra)}</textarea></label>
${cfg.rules?`<p class="muted">${esc(cfg.rules)}</p>`:""}<div id="prog" class="prog" hidden><i></i></div>
<button class="btn" id="sub">${x.id?"Enregistrer et soumettre à nouveau":"Soumettre le logiciel"}</button></form>`;
const need=()=>{
  if(!me){view(`<div class="card"><h2>Connexion requise</h2><p>Connectez-vous avec Google, GitHub ou votre <a href="#/login">adresse e-mail</a> (en haut à droite) pour continuer.</p></div>`);return true}
  const isPwd=me.providerData.some(p=>p.providerId==="password");
  if(isPwd&&!me.emailVerified){
    view(`<div class="card"><h2>Vérification d'e-mail requise</h2><p>Votre adresse e-mail (<b>${esc(me.email)}</b>) n'est pas encore vérifiée. Cliquez sur le lien reçu par e-mail (pensez aux spams) avant de publier.</p>
    <p class="row"><button class="btn" id="v-chk">J'ai vérifié mon e-mail</button><button class="btn ghost" id="v-res">Renvoyer l'e-mail</button></p></div>`);
    $("#v-chk").onclick=async()=>{await me.reload();me=auth.currentUser;route()};
    $("#v-res").onclick=async()=>{try{await sendEmailVerification(me);toast("E-mail de vérification renvoyé.")}catch(e){toast("Erreur : "+e.message)}};
    return true;
  }
  return false;
};
const ext=n=>n.split(".").pop().toLowerCase();
function ghUpload(gh,path,file,cb){
  return new Promise((ok,ko)=>{
    const r=new FileReader();
    r.onload=()=>{
      const b64=r.result.split(",")[1],br=gh.branch||"main",xhr=new XMLHttpRequest();
      xhr.open("PUT",`https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/${path.split("/").map(encodeURIComponent).join("/")}`);
      xhr.setRequestHeader("Authorization","Bearer "+gh.token);
      xhr.setRequestHeader("Accept","application/vnd.github+json");
      xhr.setRequestHeader("Content-Type","application/json");
      xhr.upload.onprogress=e=>{if(e.lengthComputable&&cb)cb(e.loaded/e.total)};
      xhr.onload=()=>{
        if(xhr.status>=200&&xhr.status<300){
          ok(`https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/${encodeURIComponent(br)}/${path.split("/").map(encodeURIComponent).join("/")}`);
        }else{
          let m=`Erreur GitHub (${xhr.status})`;
          try{m=JSON.parse(xhr.responseText).message||m}catch{}
          ko(new Error(m));
        }
      };
      xhr.onerror=()=>ko(new Error("Erreur réseau lors de l'envoi vers GitHub."));
      xhr.send(JSON.stringify({message:`SoftNest: upload ${path}`,content:b64,branch:br}));
    };
    r.onerror=()=>ko(new Error("Erreur de lecture du fichier."));
    r.readAsDataURL(file);
  });
}
async function publishPage(id){
  if(need())return;
  let old=null;
  if(id){const s=await getDoc(doc(db,"softwares",id));if(!s.exists()||s.data().developer_uid!==me.uid||!["pending","rejected"].includes(s.data().status))throw Object.assign(new Error("Modification impossible."),{code:"nf"});old={id,...s.data()}}
  view(`<h1>${old?"Modifier la publication":"Publier un logiciel"}</h1>${old&&old.reject_reason?`<p><span class="st rejected">Refusée</span> Motif : ${esc(old.reject_reason)}</p>`:""}${formHtml(old||{})}`);
  $("#f").onsubmit=e=>submit(e,old);
}
async function submit(e,old){
  e.preventDefault();const v=new FormData(e.target),btn=$("#sub"),pr=$("#prog"),bar=pr.firstChild;
  const prog=p=>{pr.hidden=false;bar.style.width=Math.round(p*100)+"%"};btn.disabled=true;
  try{
    const base={name:v.get("name").trim(),description:v.get("description").trim(),category:v.get("category"),version:v.get("version").trim(),license:v.get("license"),systems:v.getAll("systems"),extra:v.get("extra").trim()};
    if(!base.systems.length)throw Error("Choisissez au moins un système compatible.");
    if(old){await updateDoc(doc(db,"softwares",old.id),{...base,status:"pending",reject_reason:deleteField(),updated_at:serverTimestamp()});toast("Modifications envoyées pour validation.");location.hash="#/mine";return}
    const lf=v.get("logo"),ff=v.get("file");
    if(ff.size>cfg.max_file_mb*1048576)throw Error("Le fichier dépasse "+cfg.max_file_mb+" Mo.");
    if(lf.size>cfg.max_logo_mb*1048576)throw Error("Le logo dépasse "+cfg.max_logo_mb+" Mo.");
    if(!cfg.allowed_ext.includes(ext(ff.name)))throw Error("Type de fichier non autorisé. Types acceptés : "+cfg.allowed_ext.join(", ")+".");
    const ghSnap=await getDoc(doc(db,"settings","github")),gh=ghSnap.exists()?ghSnap.data():null;
    if(!gh||!gh.owner||!gh.repo||!gh.token)throw Error("Le stockage GitHub n'est pas encore configuré par l'administrateur.");
    const id=doc(collection(db,"softwares")).id,safe=n=>n.replace(/[^\w.\- ()]/g,"_"),dir=`softwares/${me.uid}/${id}`,lp=`${dir}/logo/logo.${ext(lf.name)}`,fp=`${dir}/file/${safe(ff.name)}`;
    const sha=await sha256(ff);
    const logoUrl=await ghUpload(gh,lp,lf,p=>prog(p*.05));
    const fileUrl=await ghUpload(gh,fp,ff,p=>prog(.05+p*.95));
    await setDoc(doc(db,"softwares",id),{...base,developer_uid:me.uid,developer_name:me.displayName||me.email||"Anonyme",logo_url:logoUrl,logo_path:lp,file_url:fileUrl,file_path:fp,file_name:ff.name,file_size:ff.size,sha256:sha,status:"pending",downloads:0,created_at:serverTimestamp(),updated_at:serverTimestamp()});
    toast("Logiciel soumis. Il sera visible après validation.");location.hash="#/mine";
  }catch(err){toast(err.code==="permission-denied"?"Envoi refusé par les règles de sécurité (type ou taille de fichier, ou compte suspendu).":err.message);btn.disabled=false;pr.hidden=true}
}
async function mine(){
  if(need())return;
  const s=await getDocs(query(collection(db,"softwares"),where("developer_uid","==",me.uid)));
  const a=s.docs.map(d=>({id:d.id,...d.data()})).sort((x,y)=>((y.created_at&&y.created_at.seconds)||0)-((x.created_at&&x.created_at.seconds)||0));
  view(`<h1>Mes logiciels</h1><p><a class="btn" href="#/publish">Publier un logiciel</a></p>`+(a.length?a.map(x=>`<div class="card item">${logo(x)}<div class="grow"><b>${esc(x.name)}</b> <span class="muted">v${esc(x.version)}</span>
  ${x.status==="rejected"&&x.reject_reason?`<div class="muted">Motif du refus : ${esc(x.reject_reason)}</div>`:""}<div class="muted">${x.downloads||0} téléchargement(s)</div></div>
  <span class="st ${x.status}">${ST[x.status]||x.status}</span>${x.status==="published"?`<a class="btn ghost" href="#/software/${x.id}">Voir</a>`:""}${["pending","rejected"].includes(x.status)?`<a class="btn ghost" href="#/publish/${x.id}">Modifier</a>`:""}</div>`).join(""):`<p class="muted">Vous n'avez encore proposé aucun logiciel.</p>`));
}

/* ---------- routeur ---------- */
async function route(){
  const [p,a]=location.hash.replace(/^#\/?/,"").split("/");
  try{
    if(!cfg.loaded){await loadCfg();cfg.loaded=true}
    if(p==="software"&&a)await detail(a);else if(p==="download"&&a)download(a);
    else if(p==="login")loginPage();else if(p==="publish")await publishPage(a);else if(p==="mine")await mine();else await home();
  }catch(e){view(`<div class="card"><h2>Page indisponible</h2><p>${esc(e.code==="permission-denied"||e.code==="nf"?"Ce contenu n'existe pas ou n'est pas disponible.":e.message)}</p><a href="#/">Retour à l'accueil</a></div>`)}
}
window.addEventListener("hashchange",route);
$("#q").addEventListener("input",e=>{F.q=e.target.value;if(location.hash===""||location.hash==="#/"){if(cache)list()}else location.hash="#/"});
