# SoftNest

Plateforme de publication, de découverte et de téléchargement de logiciels open source.

- `website/` : site statique servi par Cloudflare Workers Assets.
- `src/index.js` : Worker Cloudflare pour les uploads authentifiés et le relais des fichiers privés GitHub.
- `admin/` : aucune source SoftNest Admin n’est présente dans ce dépôt. Les changements de badges peuvent être faits avec `backend/set_badges.py`.
- `backend/` : outils Firebase Admin SDK.
- `firebase/` : règles Firestore et configuration du CLI.
- `documentation/` : guides de configuration et déploiement.

## Fonctionnement

1. L’utilisateur authentifié soumet une fiche et deux fichiers. Le navigateur envoie les fichiers au Worker avec un Firebase ID token; le Worker vérifie le token et l’état suspendu, puis utilise le secret `GITHUB_TOKEN` pour téléverser uniquement dans `opensoftware-official/softnestdata`.
2. Le PAT n’est jamais envoyé au navigateur et n’est plus stocké/lu dans Firestore. Les règles interdisent désormais l’accès client à `settings/github`.
3. Les fichiers restent dans le dépôt GitHub privé. Le Worker les sert par `/api/file/...`; la page de téléchargement vérifie toujours l’empreinte SHA-256.
4. Les badges `verified` et `security_verified` s’affichent pour les fiches publiées. Ils sont attribués avec Firebase Admin SDK; les règles Firestore n’autorisent pas les utilisateurs à les modifier.

## Déploiement et secrets

Configurez `GITHUB_TOKEN` en **Secret** dans les variables Production du Worker Cloudflare. `wrangler.toml` contient seulement les noms publics du dépôt et de Firebase. Après chaque mise à jour des règles, déployez-les avec `firebase deploy --only firestore:rules`. Le déploiement du dépôt `main` déclenche le build Cloudflare.

**Important :** le PAT précédemment exposé doit être révoqué. Si un nouveau PAT a également été utilisé dans le navigateur ou enregistré dans Firestore, révoquez-le et créez-en un autre. Supprimez manuellement l’ancien document `settings/github` de Firestore.

## Vérifications

La connexion à un vrai projet Firebase, les règles déployées, le secret Cloudflare, les droits du PAT et le déploiement en production nécessitent une vérification dans les consoles correspondantes. Ne partagez jamais les secrets ou les clés Firebase Admin.
