// Logique de téléchargement : vérifie le statut, récupère le fichier depuis le dépôt GitHub,
// contrôle son empreinte, incrémente le compteur, puis l'enregistre sous son nom d'origine sans quitter le domaine SoftNest.
import {doc,getDoc,collection,writeBatch,increment,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export async function sha256(blob){
  const h=await crypto.subtle.digest("SHA-256",await blob.arrayBuffer());
  return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("");
}

export async function downloadSoftware(db,id,say){
  let d;
  try{
    const s=await getDoc(doc(db,"softwares",id));
    if(!s.exists()||s.data().status!=="published") throw new Error("x");
    d=s.data();
  }catch{ say("Ce logiciel n'est pas disponible au téléchargement.",true); return; }
  try{
    if(!d.file_url) throw new Error("Lien de fichier manquant.");
    say("Récupération de "+d.file_name+"...");
    const res=await fetch(d.file_url);
    if(!res.ok) throw new Error("Fichier introuvable sur le dépôt ("+res.status+").");
    const blob=await res.blob();
    say("Vérification de l'intégrité du fichier...");
    if(d.sha256 && await sha256(blob)!==d.sha256) throw new Error("Le fichier ne correspond pas à son empreinte SHA-256. Téléchargement annulé.");
    try{
      const b=writeBatch(db);
      b.update(doc(db,"softwares",id),{downloads:increment(1)});
      b.set(doc(collection(db,"download_events")),{software_id:id,day:new Date().toISOString().slice(0,10),ts:serverTimestamp()});
      await b.commit();
    }catch(e){console.warn("Compteur non mis à jour",e)}
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob); a.download=d.file_name; document.body.append(a); a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},5000);
    say("Le téléchargement de "+d.file_name+" a démarré.");
  }catch(e){
    say("Téléchargement impossible : "+e.message,true);
  }
}
