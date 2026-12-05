import { firebaseConfig } from "./firebase-config.js";
import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GithubAuthProvider,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// SoftNest's main app owns its existing Firebase instance. Reuse it if available.
const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const root = document.querySelector("#app");
const nav = document.querySelector("#nav");
let currentUser = auth.currentUser;
let messageTimer;

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));
const toast = (message) => {
  let element = document.querySelector(".ui-toast");
  if (!element) {
    element = document.createElement("div");
    element.className = "ui-toast";
    element.setAttribute("role", "status");
    document.body.append(element);
  }
  element.textContent = message;
  element.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => { element.hidden = true; }, 4500);
};
const googleMark = '<svg aria-hidden="true" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18Z"/><path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.2 11.4-8.2Z"/></svg>';
const githubMark = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.3.8-.6v-2.1c-3.1.7-3.8-1.3-3.8-1.3-.5-1.3-1.2-1.6-1.2-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 .1.7 2.3 3.3 1.6.1-.7.4-1.2.7-1.5-2.5-.3-5.1-1.3-5.1-5.5 0-1.2.4-2.1 1.1-2.9-.1-.3-.5-1.4.1-2.9 0 0 .9-.3 3 1.1a10.5 10.5 0 0 1 5.5 0c2.1-1.4 3-1.1 3-1.1.6 1.5.2 2.6.1 2.9.7.8 1.1 1.7 1.1 2.9 0 4.2-2.6 5.2-5.1 5.5.4.3.8 1 .8 2v3c0 .3.2.7.8.6A11.1 11.1 0 0 0 12 .9Z"/></svg>';

function setNav() {
  if (!nav) return;
  document.body.classList.toggle("ui-authenticated", Boolean(currentUser));
  if (currentUser) {
    if (!nav.querySelector("#softnest-settings-link")) {
      const link = document.createElement("a");
      link.id = "softnest-settings-link";
      link.href = "#/settings";
      link.className = "btn ghost settings-nav-link";
      link.textContent = "Réglages";
      nav.append(link);
    }
  } else {
    nav.querySelector("#softnest-settings-link")?.remove();
  }
}

function loginView() {
  if (!root || location.hash !== "#/login") return;
  if (currentUser) {
    location.hash = "#/";
    return;
  }
  root.dataset.uiEnhancementRoute = "login";
  document.body.classList.add("ui-auth-page");
  root.innerHTML = `
    <section class="auth-shell" aria-labelledby="auth-title">
      <div class="auth-intro"><a class="auth-brand" href="#/">Soft<span>Nest</span></a><p class="eyebrow">LA COMMUNAUTÉ OPEN SOURCE</p><h1 id="auth-title">Ravi de vous revoir.</h1><p>Connectez-vous pour publier vos logiciels, suivre vos envois et retrouver votre espace.</p><div class="auth-art" aria-hidden="true"><span>✦</span><i></i><b></b></div></div>
      <div class="auth-panel">
        <div class="auth-heading"><h2>Connexion</h2><p>Choisissez une méthode pour continuer.</p></div>
        <div class="provider-buttons">
          <button class="provider-button" id="login-google" type="button">${googleMark}<span>Continuer avec Google</span></button>
          <button class="provider-button" id="login-github" type="button">${githubMark}<span>Continuer avec GitHub</span></button>
        </div>
        <div class="auth-divider"><span>ou avec votre e-mail</span></div>
        <form id="auth-form" class="auth-form" novalidate>
          <label for="auth-email">Adresse e-mail</label><input id="auth-email" name="email" type="email" autocomplete="email" placeholder="vous@exemple.fr" required>
          <div class="password-label"><label for="auth-password">Mot de passe</label><button id="forgot-password" type="button" class="text-action">Mot de passe oublié ?</button></div>
          <input id="auth-password" name="password" type="password" autocomplete="current-password" minlength="6" placeholder="6 caractères minimum">
          <label id="display-name-label" class="auth-name-label" for="auth-name" hidden>Nom affiché</label><input id="auth-name" name="displayName" autocomplete="name" maxlength="60" placeholder="Votre nom" hidden>
          <p id="auth-feedback" class="auth-feedback" role="status" aria-live="polite"></p>
          <button id="auth-submit" class="btn auth-submit" type="submit">Se connecter</button>
        </form>
        <p class="auth-switch"><span id="auth-switch-copy">Nouveau sur SoftNest ?</span> <button id="auth-switch" class="text-action" type="button">Créer un compte</button></p>
        <a class="back-link" href="#/">← Retour au catalogue</a>
      </div>
    </section>`;

  const form = root.querySelector("#auth-form");
  const emailInput = root.querySelector("#auth-email");
  const passwordInput = root.querySelector("#auth-password");
  const nameInput = root.querySelector("#auth-name");
  const nameLabel = root.querySelector("#display-name-label");
  const submitButton = root.querySelector("#auth-submit");
  const feedback = root.querySelector("#auth-feedback");
  let mode = "signin";
  const tell = (text, isError = false) => {
    feedback.textContent = text;
    feedback.classList.toggle("is-error", isError);
  };
  const busy = (value) => {
    root.querySelectorAll(".provider-button,#auth-submit").forEach((button) => { button.disabled = value; });
  };
  root.querySelector("#login-google").onclick = () => providerLogin(new GoogleAuthProvider(), tell, busy);
  root.querySelector("#login-github").onclick = () => providerLogin(new GithubAuthProvider(), tell, busy);
  root.querySelector("#auth-switch").onclick = () => {
    mode = mode === "signup" ? "signin" : "signup";
    const signup = mode === "signup";
    nameInput.hidden = nameLabel.hidden = !signup;
    nameInput.required = signup;
    passwordInput.autocomplete = signup ? "new-password" : "current-password";
    submitButton.textContent = signup ? "Créer mon compte" : "Se connecter";
    root.querySelector("#auth-switch-copy").textContent = signup ? "Vous avez déjà un compte ?" : "Nouveau sur SoftNest ?";
    root.querySelector("#auth-switch").textContent = signup ? "Se connecter" : "Créer un compte";
    root.querySelector("#forgot-password").hidden = signup;
    tell("");
  };
  root.querySelector("#forgot-password").onclick = async () => {
    const email = emailInput.value.trim();
    if (!email) return tell("Saisissez d’abord votre adresse e-mail.", true);
    try {
      await sendPasswordResetEmail(auth, email);
      tell("Si un compte correspond à cette adresse, un e-mail de réinitialisation a été envoyé.");
    } catch (error) {
      tell(authMessage(error), true);
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || password.length < 6) return tell("Entrez une adresse valide et un mot de passe d’au moins 6 caractères.", true);
    busy(true);
    try {
      if (mode === "signup") {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        const displayName = nameInput.value.trim();
        if (displayName) await updateProfile(credential.user, { displayName });
        await sendEmailVerification(credential.user);
        tell("Compte créé. Vérifiez votre boîte e-mail pour confirmer l’adresse.");
      } else {
        const credential = await signInWithEmailAndPassword(auth, email, password);
        if (!credential.user.emailVerified) toast("Pensez à vérifier votre adresse e-mail.");
        location.hash = "#/";
      }
    } catch (error) {
      tell(authMessage(error), true);
      busy(false);
    }
  };
}

async function providerLogin(provider, tell, busy) {
  busy(true);
  try {
    await signInWithPopup(auth, provider);
    location.hash = "#/";
  } catch (error) {
    if (!String(error.code).includes("popup-closed") && !String(error.code).includes("cancelled-popup")) {
      tell(authMessage(error), true);
    }
    busy(false);
  }
}

function authMessage(error) {
  const messages = {
    "auth/invalid-credential": "Adresse e-mail ou mot de passe incorrect.",
    "auth/email-already-in-use": "Un compte existe déjà avec cette adresse e-mail.",
    "auth/weak-password": "Choisissez un mot de passe plus robuste.",
    "auth/unauthorized-domain": "Ce domaine n’est pas autorisé dans Firebase Authentication.",
    "auth/popup-blocked": "Autorisez les fenêtres pop-up pour continuer.",
    "auth/too-many-requests": "Trop de tentatives. Réessayez plus tard."
  };
  return messages[error.code] || "Connexion impossible. Vérifiez les paramètres Firebase et réessayez.";
}

function settingsView() {
  if (!root || location.hash !== "#/settings") return;
  root.dataset.uiEnhancementRoute = "settings";
  document.body.classList.remove("ui-auth-page");
  if (!currentUser) {
    root.innerHTML = '<section class="settings-page"><div class="settings-card"><p class="eyebrow">ESPACE PERSONNEL</p><h1>Réglages</h1><p>Connectez-vous pour gérer votre compte et vos préférences.</p><a class="btn" href="#/login">Se connecter</a></div></section>';
    return;
  }
  const displayName = currentUser.displayName || "";
  const email = currentUser.email || "";
  const dark = localStorage.getItem("softnest_theme") === "dark";
  root.innerHTML = `
    <section class="settings-page"><div class="settings-title"><div><p class="eyebrow">VOTRE ESPACE</p><h1>Réglages</h1><p class="muted">Gérez votre profil et vos préférences.</p></div><a class="back-link" href="#/">← Retour au catalogue</a></div>
      <div class="settings-layout"><nav class="settings-menu" aria-label="Sections des réglages"><a href="#profile" class="active">Profil</a><a href="#appearance">Apparence</a><a href="#security">Sécurité</a></nav>
      <div class="settings-content">
        <section class="settings-card" id="profile"><h2>Profil</h2><p class="muted">Ces informations sont associées à votre compte.</p><form id="profile-form" class="settings-form"><label for="settings-name">Nom affiché</label><input id="settings-name" name="displayName" value="${esc(displayName)}" maxlength="60" autocomplete="name"><label>Adresse e-mail</label><div class="email-readonly">${esc(email || "Adresse non disponible")} <span class="verification-pill ${currentUser.emailVerified ? "verified" : ""}">${currentUser.emailVerified ? "Vérifiée" : "Non vérifiée"}</span></div><button class="btn" type="submit">Enregistrer le nom</button><p id="profile-feedback" class="settings-feedback" role="status"></p></form></section>
        <section class="settings-card" id="appearance"><h2>Apparence</h2><p class="muted">Choisissez le thème enregistré sur cet appareil.</p><label class="theme-option"><span><strong>Thème sombre</strong><small>Appliquer un fond sombre au site.</small></span><input id="theme-toggle" type="checkbox" ${dark ? "checked" : ""}><span class="switch" aria-hidden="true"></span></label></section>
        <section class="settings-card" id="security"><h2>Sécurité du compte</h2><p class="muted">Les mots de passe et fournisseurs de connexion sont gérés par Firebase Authentication.</p><div class="security-actions">${email ? '<button id="reset-password" class="btn ghost" type="button">Envoyer un lien de réinitialisation</button>' : ""}${!currentUser.emailVerified && email ? '<button id="verify-email" class="btn ghost" type="button">Renvoyer l’e-mail de vérification</button>' : ""}<button id="sign-out" class="btn danger-button" type="button">Se déconnecter</button></div></section>
      </div></div>
    </section>`;
  root.querySelector("#profile-form").onsubmit = async (event) => {
    event.preventDefault();
    const feedback = root.querySelector("#profile-feedback");
    try {
      await updateProfile(currentUser, { displayName: root.querySelector("#settings-name").value.trim() });
      feedback.textContent = "Nom affiché mis à jour.";
      toast("Profil mis à jour.");
    } catch {
      feedback.textContent = "Impossible de mettre à jour le profil. Réessayez.";
    }
  };
  root.querySelector("#theme-toggle").onchange = (event) => {
    localStorage.setItem("softnest_theme", event.target.checked ? "dark" : "light");
    applyTheme();
  };
  root.querySelector("#sign-out").onclick = async () => {
    await signOut(auth);
    location.hash = "#/";
  };
  root.querySelector("#reset-password")?.addEventListener("click", async () => {
    try { await sendPasswordResetEmail(auth, email); toast("Si un compte correspond à cette adresse, un lien a été envoyé."); }
    catch { toast("Impossible d’envoyer l’e-mail. Réessayez plus tard."); }
  });
  root.querySelector("#verify-email")?.addEventListener("click", async () => {
    try { await sendEmailVerification(currentUser); toast("E-mail de vérification envoyé."); }
    catch { toast("Impossible d’envoyer l’e-mail de vérification."); }
  });
}

function applyTheme() {
  document.documentElement.dataset.theme = localStorage.getItem("softnest_theme") === "dark" ? "dark" : "light";
}
function renderRoute() {
  setNav();
  if (location.hash === "#/login") loginView();
  else if (location.hash === "#/settings") settingsView();
  else {
    document.body.classList.remove("ui-auth-page");
    if (root) root.dataset.uiEnhancementRoute = "";
  }
}

applyTheme();
onAuthStateChanged(auth, (user) => {
  currentUser = user;
  setNav();
  renderRoute();
});
window.addEventListener("hashchange", renderRoute);
// The original app rerenders #app asynchronously on route changes. Reapply only our
// dedicated routes if that happens, without observing our own DOM replacements endlessly.
new MutationObserver(() => {
  const wanted = location.hash === "#/login" ? "login" : location.hash === "#/settings" ? "settings" : "";
  if (wanted && root?.dataset.uiEnhancementRoute !== wanted) renderRoute();
}).observe(root, { childList: true });
renderRoute();
