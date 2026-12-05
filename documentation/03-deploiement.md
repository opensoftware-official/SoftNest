# Déploiement sur GitHub Pages

1. Créez un dépôt GitHub. Poussez le contenu du dossier `website/` à la racine du dépôt (ou dans `/docs`). Ne poussez jamais la clé de compte de service.
2. Settings > Pages > Source : branche `main`, dossier racine (ou /docs).
3. Domaine perso : Settings > Pages > Custom domain = `softnest.fr`, cochez Enforce HTTPS. Chez votre registrar : enregistrements A vers 185.199.108.153 / .109.153 / .110.153 / .111.153 et CNAME `www` vers `VOTRE-COMPTE.github.io`. GitHub crée le fichier CNAME.
4. `404.html` redirige `https://softnest.fr/download/ID` vers la page de téléchargement du site, qui sert le fichier sans quitter le domaine.
5. Vérifiez : connexion Google/GitHub, soumission d'un logiciel de test, validation dans SoftNest Admin, téléchargement, compteur.
6. Pour mettre à jour le site : poussez les fichiers modifiés. Règles : `firebase deploy --only firestore:rules`.
