import { firebaseConfig } from "./firebase-config.js";
import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const root = document.querySelector("#app");
const nav = document.querySelector("#nav");
let user = auth.currentUser;
let resendTimer;

function isEmailPasswordAccount(value) {
  return Boolean(value?.providerData?.some((provider) => provider.providerId === "password"));
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function renderNav() {
  if (!nav) return;
  if (!user) {
    nav.innerHTML = '<a class="btn auth-nav-cta" href="#/login">Se connecter</a>';
  } else if (isEmailPasswordAccount(user) && !user.emailVerified) {
    nav.innerHTML = '<a class="btn auth-nav-cta" href="#/verify-email">Vérifier mon e-mail</a>';
  }
  // For verified users, keep the main application's publication/account navigation intact.
}
function showVerificationPage() {
  if (!root || location.hash !== "#/verify-email") return;
  document.body.classList.add("ui-auth-page");
  root.dataset.authPolishRoute = "verify-email";
  const email = escapeHtml(user?.email || "votre adresse e-mail");
  root.innerHTML = `
    <section class="verify-shell" aria-labelledby="verify-title">
      <div class="verify-icon" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M10 18.5A5.5 5.5 0 0 1 15.5 13h33a5.5 5.5 0 0 1 5.5 5.5v27a5.5 5.5 0 0 1-5.5 5.5h-33a5.5 5.5 0 0 1-5.5-5.5z"/><path d="m12 18 20 16 20-16"/><path d="m43 43 5 5 9-11"/></svg></div>
      <p class="eyebrow">UNE DERNIÈRE ÉTAPE</p>
      <h1 id="verify-title">Vérifiez votre adresse e-mail</h1>
      <p class="verify-copy">Nous avons envoyé un lien de confirmation à <strong>${email}</strong>. Cliquez sur ce lien pour activer votre compte SoftNest.</p>
      <div class="verify-steps"><span>1</span><p>Ouvrez l’e-mail de vérification envoyé par Firebase.</p><span>2</span><p>Cliquez sur le bouton de confirmation.</p><span>3</span><p>Revenez ici et confirmez la vérification.</p></div>
      <p id="verify-feedback" class="verify-feedback" role="status" aria-live="polite">Pensez à vérifier vos courriers indésirables.</p>
      <div class="verify-actions"><button id="verify-check" class="btn" type="button">J’ai vérifié mon adresse</button><button id="verify-resend" class="btn ghost" type="button">Renvoyer l’e-mail</button></div>
      <button id="verify-signout" class="verify-signout" type="button">Utiliser un autre compte</button>
    </section>`;
  const feedback = root.querySelector("#verify-feedback");
  const resend = root.querySelector("#verify-resend");
  root.querySelector("#verify-check").onclick = async () => {
    const button = root.querySelector("#verify-check");
    button.disabled = true;
    try {
      await auth.currentUser?.reload();
      user = auth.currentUser;
      if (user?.emailVerified) {
        location.hash = "#/";
      } else {
        feedback.textContent = "La vérification n’apparaît pas encore. Ouvrez le lien reçu par e-mail, puis réessayez.";
        feedback.classList.add("is-error");
        button.disabled = false;
      }
    } catch {
      feedback.textContent = "Impossible de vérifier l’état du compte. Vérifiez votre connexion puis réessayez.";
      feedback.classList.add("is-error");
      button.disabled = false;
    }
  };
  resend.onclick = async () => {
    if (!auth.currentUser) {
      feedback.textContent = "Votre session a expiré. Reconnectez-vous pour demander un nouveau lien.";
      feedback.classList.add("is-error");
      return;
    }
    resend.disabled = true;
    try {
      const continueUrl = `${location.origin}${location.pathname}#/verify-email`;
      await sendEmailVerification(auth.currentUser, { url: continueUrl });
      feedback.textContent = `Un nouveau lien a été envoyé à ${user.email}.`;
      feedback.classList.remove("is-error");
      let seconds = 30;
      resend.textContent = `Renvoyer dans ${seconds} s`;
      clearInterval(resendTimer);
      resendTimer = setInterval(() => {
        seconds -= 1;
        resend.textContent = seconds > 0 ? `Renvoyer dans ${seconds} s` : "Renvoyer l’e-mail";
        if (seconds <= 0) {
          clearInterval(resendTimer);
          resend.disabled = false;
        }
      }, 1000);
    } catch (error) {
      feedback.textContent = error.code === "auth/too-many-requests"
        ? "Trop de demandes. Patientez avant de réessayer."
        : "L’e-mail n’a pas pu être envoyé. Vérifiez les paramètres Firebase et réessayez.";
      feedback.classList.add("is-error");
      resend.disabled = false;
    }
  };
  root.querySelector("#verify-signout").onclick = async () => {
    await signOut(auth);
    location.hash = "#/login";
  };
}
function route() {
  if (location.hash === "#/verify-email") showVerificationPage();
  else {
    document.body.classList.remove("ui-auth-page");
    if (root) root.dataset.authPolishRoute = "";
  }
}

onAuthStateChanged(auth, (nextUser) => {
  user = nextUser;
  renderNav();
  if (isEmailPasswordAccount(user) && !user.emailVerified && location.hash !== "#/verify-email") {
    location.hash = "#/verify-email";
    return;
  }
  if (user?.emailVerified && location.hash === "#/verify-email") {
    // Keep the page open until the user presses the confirmation button, making the result explicit.
  }
  route();
});
window.addEventListener("hashchange", route);
new MutationObserver(() => {
  if (location.hash === "#/verify-email" && root?.dataset.authPolishRoute !== "verify-email") {
    showVerificationPage();
  }
}).observe(root, { childList: true });
renderNav();
route();
