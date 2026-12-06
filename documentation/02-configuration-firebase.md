# Configuration Firebase et stockage GitHub

1. Console Firebase > créer un projet (le forfait gratuit **Spark** suffit pour Auth + Firestore).
2. Authentication > activer Google, Adresse e-mail/Mot de passe et, si souhaité, la connexion par lien.
3. Firestore Database : créer en mode production.
4. Projet > Paramètres > Vos applications > Web : configurez `website/js/firebase-config.js`.
5. Déployer les règles Firestore :
   ```
   cd firebase
   firebase use --add
   firebase deploy --only firestore:rules
   ```
6. Créez un dépôt GitHub dédié `opensoftware-official/softnestdata`. Il peut rester privé : les uploads et téléchargements passent par le Worker. Créez un Fine-grained PAT limité uniquement à ce dépôt, avec **Contents: Read and write**. Aucun autre dépôt ou permission n’est nécessaire.
7. Dans Cloudflare Workers & Pages > `softnest` > Settings > Variables and Secrets > **Production**, créez `GITHUB_TOKEN` de type **Secret** et collez le PAT dans sa valeur. Ne mettez jamais ce token dans `wrangler.toml`, Firestore, le site web, un commit, une capture ou un chat. Le code Worker ne l’envoie jamais au navigateur.
8. Les variables publiques non secrètes `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`, `FIREBASE_PROJECT_ID` et `FIREBASE_API_KEY` sont configurées dans `wrangler.toml`. Le Firebase Web API key est une clé publique de configuration, pas une clé de compte de service.
9. Redéployez le Worker après avoir défini le secret. Les uploads créent des fichiers dans `softnestdata/softwares/{uid}/{id}/...`; le Worker les sert ensuite via `/api/file/...`, sans rendre le dépôt privé public.
10. Supprimez l’ancien document Firestore `settings/github` (il peut contenir le PAT révoqué). Les règles mises à jour refusent désormais toute lecture/écriture navigateur de ce document. Le Worker ne lit plus ce document.
11. Pour gérer les badges sans l’interface d’administration absente du dépôt, utilisez le script Admin SDK `backend/set_badges.py`. Exemple :
    ```
    pip install firebase-admin
    python backend/set_badges.py service-account.json ID_DU_LOGICIEL --verified --security-verified
    ```
    La clé de service doit rester sur le poste admin et hors dépôt. « Sécurité examinée » signifie qu’un examen a été réalisé, pas qu’un logiciel est garanti sans vulnérabilité.
12. Limites actuelles : 90 Mo par installateur (limite prudente du Worker) et 2 Mo par logo. Authentification et statut suspendu vérifiés côté Worker avant upload.
