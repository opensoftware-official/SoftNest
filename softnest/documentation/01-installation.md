# Installation

## Prérequis
- Python 3.10+, Node.js (pour le CLI Firebase), un compte Google et un compte GitHub.
- `npm install -g firebase-tools` puis `firebase login`.

## SoftNest Admin
```
cd admin
python -m venv .venv
.venv\Scripts\activate        (Linux/macOS : source .venv/bin/activate)
pip install -r requirements.txt
python softnest_admin.py
```
Au premier lancement : choisissez la clé de compte de service (.json). La clé est copiée dans `%APPDATA%\SoftNestAdmin` (ou `~/.config/SoftNestAdmin`) avec des droits restreints. Elle n'est jamais incluse dans le .exe. Configurez ensuite le dépôt GitHub de stockage dans l'onglet **Paramètres**.

## Fichier .exe
Windows : `build_exe.bat` (ou `pyinstaller --onefile --windowed --name SoftNestAdmin softnest_admin.py`). Résultat dans `admin/dist/`.

## Tester le site en local
`cd website && python -m http.server 8000` puis http://localhost:8000 (ajoutez `localhost` aux domaines autorisés d'Authentication).
