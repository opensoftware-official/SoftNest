# Configuration Firebase et stockage GitHub

1. Console Firebase > créer un projet (le forfait gratuit **Spark** suffit, ne passez pas à Blaze).
2. Authentication > Méthode de connexion : activer Google, Adresse e-mail/Mot de passe (avec lien envoyé par e-mail si souhaité), et éventuellement GitHub.
   - GitHub (optionnel) : créez une OAuth App sur github.com/settings/developers, "Authorization callback URL" = `https://VOTRE-PROJET.firebaseapp.com/__/auth/handler`, puis collez Client ID / Secret dans Firebase.
   - Authentication > Paramètres > Domaines autorisés : ajoutez `softnest.fr`, `www.softnest.fr`, `VOTRE-COMPTE.github.io` (et `localhost` pour les tests).
3. Firestore Database : créer en mode production (n'activez pas Firebase Storage).
4. Projet > Paramètres > Vos applications > Web : copiez la configuration dans `website/js/firebase-config.js`.
5. Déployer les règles Firestore :
   ```
   cd firebase
   firebase use --add          (choisir le projet)
   firebase deploy --only firestore:rules
   ```
6. Créer le dépôt GitHub de stockage des logiciels :
   - Créez un dépôt GitHub **public** dédié uniquement aux fichiers (ex. `softnest-files`), initialisé avec un `README.md` (pour avoir la branche `main`).
   - Sur GitHub > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** : créez un token restreint **uniquement** à ce dépôt (`Only select repositories`), avec comme seule permission **Repository permissions > Contents : Read and write**.
7. Console Firebase > Paramètres > Comptes de service > "Générer une nouvelle clé privée". Gardez ce fichier hors du dépôt Git et hors du site : il ne sert qu'à SoftNest Admin et à `backend/set_admin.py`.
8. Dans **SoftNest Admin > Paramètres**, renseignez le propriétaire GitHub, le nom du dépôt, la branche (`main`) et le token GitHub, puis cliquez sur **Enregistrer les paramètres** (la clé est stockée dans Firestore `settings/github`).
9. Limites : le plafond absolu est de 100 Mo par fichier (limite de l'API GitHub Contents et de `firestore.rules`) et 2 Mo pour les logos ; SoftNest Admin > Paramètres règle les limites plus fines appliquées par le site.
