import { firebaseConfig } from "./firebase-config.js";
import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDoc, getFirestore, doc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getFirestore(app);
const labels = [
  { key: "verified", label: "✓ Fiche examinée", title: "Fiche examinée par l’équipe SoftNest." },
  { key: "security_verified", label: "◆ Sécurité examinée", title: "Un examen de sécurité a été effectué. Cela ne garantit pas l’absence de vulnérabilités." },
];

const style = document.createElement("style");
style.textContent = `
.softnest-badges{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.softnest-badge{display:inline-flex;align-items:center;padding:3px 9px;border:1px solid #86efac;border-radius:999px;background:#f0fdf4;color:#166534;font:600 12px/1.4 system-ui,sans-serif}
.softnest-badge.security{border-color:#93c5fd;background:#eff6ff;color:#1d4ed8}
`;
document.head.append(style);

function renderBadges(data) {
  return labels.filter(({ key }) => data[key] === true).map(({ key, label, title }) =>
    `<span class="softnest-badge${key === "security_verified" ? " security" : ""}" title="${title}">${label}</span>`
  ).join("");
}

async function decorateCard(anchor) {
  const match = anchor.getAttribute("href")?.match(/^#\/software\/([^/?#]+)/);
  if (!match || anchor.dataset.badgesLoaded) return;
  anchor.dataset.badgesLoaded = "true";
  try {
    const snapshot = await getDoc(doc(db, "softwares", decodeURIComponent(match[1])));
    if (!snapshot.exists() || snapshot.data().status !== "published") return;
    const badges = renderBadges(snapshot.data());
    if (!badges || !anchor.isConnected) return;
    const container = document.createElement("div");
    container.className = "softnest-badges";
    container.innerHTML = badges;
    anchor.querySelector(".tags")?.insertAdjacentElement("afterend", container);
  } catch (error) {
    console.warn("Impossible de charger les badges du logiciel.", error);
  }
}

async function decorateDetail() {
  const match = location.hash.match(/^#\/software\/([^/?#]+)/);
  const card = document.querySelector(".det > .card");
  if (!match || !card || card.dataset.badgesLoaded) return;
  card.dataset.badgesLoaded = "true";
  try {
    const snapshot = await getDoc(doc(db, "softwares", decodeURIComponent(match[1])));
    if (!snapshot.exists() || snapshot.data().status !== "published" || location.hash !== `#/software/${match[1]}`) return;
    const badges = renderBadges(snapshot.data());
    if (!badges) return;
    const container = document.createElement("div");
    container.className = "softnest-badges";
    container.innerHTML = badges;
    card.querySelector(".item")?.insertAdjacentElement("afterend", container);
  } catch (error) {
    console.warn("Impossible de charger les badges du logiciel.", error);
  }
}

function scan() {
  document.querySelectorAll('a.card.sw[href^="#/software/"]').forEach(decorateCard);
  decorateDetail();
}

new MutationObserver(scan).observe(document.querySelector("#app"), { childList: true, subtree: true });
window.addEventListener("hashchange", scan);
scan();
