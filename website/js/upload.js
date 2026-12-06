import { firebaseConfig } from "./firebase-config.js";
import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection, doc, getDoc, getFirestore, serverTimestamp, setDoc,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const MAX_FILE_BYTES = 90 * 1024 * 1024;
const ALLOWED_FILE_EXTENSIONS = new Set(["zip", "exe", "msi", "deb", "dmg", "appimage"]);
const ALLOWED_IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);
const $ = (selector) => document.querySelector(selector);

function notify(message, error = false) {
  let notice = document.querySelector("#upload-notice");
  if (!notice) {
    notice = document.createElement("p");
    notice.id = "upload-notice";
    notice.setAttribute("role", "status");
    notice.setAttribute("aria-live", "polite");
    $("#f")?.append(notice);
  }
  notice.textContent = message;
  notice.style.color = error ? "#b91c1c" : "";
}

function readFileAsBytes(file) {
  return file.arrayBuffer();
}

async function sha256(file) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeFilename(name) {
  return name.replace(/[^\w.\- ()]/g, "_").slice(0, 180);
}

async function uploadFile(file, storagePath, idToken) {
  const response = await fetch("/api/upload", {
    method: "POST",
    headers: {
      authorization: `Bearer ${idToken}`,
      "content-type": "application/octet-stream",
      "x-storage-path": storagePath,
    },
    body: await readFileAsBytes(file),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Échec de l’envoi (${response.status}).`);
  return result;
}

async function handleSubmit(event) {
  if (event.target?.id !== "f") return;
  const form = event.target;
  const data = new FormData(form);
  const logo = data.get("logo");
  const file = data.get("file");
  // Editing existing submissions has no file inputs; the existing metadata-only handler is safe.
  if (!(logo instanceof File) || !(file instanceof File) || !logo.size || !file.size) return;

  event.preventDefault();
  event.stopImmediatePropagation();
  const button = form.querySelector("#sub");
  const progress = form.querySelector("#prog");
  if (button) button.disabled = true;
  if (progress) progress.hidden = true;

  try {
    const user = auth.currentUser;
    if (!user) throw new Error("Connectez-vous avant de soumettre un logiciel.");
    const general = await getDoc(doc(db, "settings", "general"));
    const cfg = general.exists() ? general.data() : {};
    const maxFile = Math.min(Number(cfg.max_file_mb || 90), 90) * 1024 * 1024;
    const maxLogo = Math.min(Number(cfg.max_logo_mb || 2), 2) * 1024 * 1024;
    const fileExt = file.name.split(".").pop().toLowerCase();
    const logoExt = logo.name.split(".").pop().toLowerCase();
    if (file.size > maxFile || file.size > MAX_FILE_BYTES) throw new Error("Le fichier dépasse la limite de 90 Mo.");
    if (logo.size > maxLogo) throw new Error("Le logo dépasse la limite configurée (2 Mo maximum).");
    if (!ALLOWED_FILE_EXTENSIONS.has(fileExt)) throw new Error("Type de fichier non autorisé.");
    if (!ALLOWED_IMAGE_EXTENSIONS.has(logoExt)) throw new Error("Format de logo non autorisé.");

    const id = doc(collection(db, "softwares")).id;
    const dir = `softwares/${user.uid}/${id}`;
    const logoPath = `${dir}/logo/logo.${logoExt}`;
    const fileName = safeFilename(file.name);
    const filePath = `${dir}/file/${fileName}`;
    const token = await user.getIdToken();

    notify("Calcul de l’empreinte SHA-256…");
    const hash = await sha256(file);
    notify("Envoi du logo vers le stockage sécurisé…");
    const uploadedLogo = await uploadFile(logo, logoPath, token);
    notify("Envoi du logiciel…");
    const uploadedFile = await uploadFile(file, filePath, token);

    const record = {
      name: String(data.get("name") || "").trim(),
      description: String(data.get("description") || "").trim(),
      category: String(data.get("category") || ""),
      version: String(data.get("version") || "").trim(),
      license: String(data.get("license") || ""),
      systems: data.getAll("systems"),
      extra: String(data.get("extra") || "").trim(),
      developer_uid: user.uid,
      developer_name: user.displayName || user.email || "Anonyme",
      logo_url: uploadedLogo.url,
      logo_path: uploadedLogo.path,
      file_url: uploadedFile.url,
      file_path: uploadedFile.path,
      file_name: file.name,
      file_size: file.size,
      sha256: hash,
      status: "pending",
      downloads: 0,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    };
    if (!record.name || record.name.length > 80 || !record.description || record.description.length > 5000 || !record.version || record.version.length > 30 || !record.systems.length) {
      throw new Error("Vérifiez le nom, la description, la version et les systèmes compatibles.");
    }
    await setDoc(doc(db, "softwares", id), record);
    notify("Logiciel soumis. Il sera visible après validation.");
    location.hash = "#/mine";
  } catch (error) {
    notify(error.message || "Impossible d’envoyer le logiciel.", true);
    if (button) button.disabled = false;
  }
}

document.addEventListener("submit", handleSubmit, true);
