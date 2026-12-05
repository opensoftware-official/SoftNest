# SoftNest

Plateforme de publication, de découverte et de téléchargement de logiciels open source.

- `website/` : SoftNest Web, site statique (HTML/CSS/JS) hébergeable sur GitHub Pages.
- `admin/` : SoftNest Admin, logiciel de bureau Python (PySide6 + Firebase Admin SDK). Seul moyen d'administrer : il n'existe aucune page /admin.
- `backend/` : logique serveur côté administrateur (`set_admin.py`). La logique de téléchargement est dans `website/js/download.js`.
- `firebase/` : règles Firestore et configuration du CLI.
- `documentation/` : guides d'installation, de configuration Firebase, de déploiement et du premier administrateur.

## Fonctionnement en bref

1. Un utilisateur se connecte (Google ou GitHub), soumet un logiciel : le fichier et le logo sont envoyés dans un dépôt GitHub dédié (via une clé/token stockée dans Firestore), et la fiche est créée dans Firestore avec le statut `pending`.
2. L'administrateur ouvre SoftNest Admin, inspecte le fichier (empreinte SHA-256, taille, extension, archive), puis accepte ou refuse avec un motif.
3. Une fois `published`, le logiciel est visible. Le lien `https://votre-domaine/download/ID` ouvre une page SoftNest qui vérifie le statut, récupère le fichier, contrôle son empreinte, incrémente le compteur et enregistre le fichier sous son nom d'origine. L'utilisateur ne quitte jamais votre domaine et n'est jamais renvoyé vers GitHub/GitLab.

## Limites à connaître (GitHub Pages = hébergement statique)

- Il n'y a pas de serveur SoftNest qui relaie le fichier : le navigateur le récupère depuis le dépôt GitHub de stockage (`raw.githubusercontent.com`) puis l'enregistre. Les règles Firestore empêchent d'afficher un logiciel en attente, refusé ou dépublié.
- Le compteur de téléchargements est incrémenté par le navigateur (les règles n'autorisent que +1 sur un logiciel publié) : un utilisateur techniquement habile peut le gonfler. Pour un compteur infaillible il faudrait une Cloud Function (forfait Blaze) ou un petit serveur.
- Aucun forfait Blaze requis : tout fonctionne sur le forfait gratuit Spark de Firebase (Authentication + Firestore) + un dépôt GitHub public pour stocker les fichiers (plafond 100 Mo par fichier via l'API GitHub Contents).
- Sécurité du token GitHub : comme le site est statique (sans serveur relais), la clé GitHub stockée dans `settings/github` sur Firestore est lue par le navigateur des utilisateurs connectés au moment de l'envoi d'un logiciel. Utilisez impérativement un **Fine-grained Personal Access Token** limité uniquement au dépôt de stockage avec la seule permission `Contents: Read and write`.
- Protection contre les fichiers malveillants : extensions et tailles limitées (règles + site), empreinte SHA-256 vérifiée à l'envoi, par l'admin et avant chaque téléchargement, inspection manuelle obligatoire. Aucun antivirus n'est intégré : analysez les fichiers avant de les accepter.
- Le site charge tous les logiciels publiés pour filtrer côté navigateur (adapté à quelques centaines de fiches ; au-delà, ajouter de la pagination ou un moteur de recherche).
- Testé ici : syntaxe de tout le code, interface Admin en hors ligne avec un faux backend. Non testé : connexion à un vrai projet Firebase, OAuth Google/GitHub, PyInstaller. Suivez les guides et signalez-moi toute erreur rencontrée.

Licence et contenus : à vous de les définir.
