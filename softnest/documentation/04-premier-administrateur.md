# Créer le premier administrateur

1. Connectez-vous une fois sur le site avec le compte (Google ou GitHub) qui sera administrateur.
2. Exécutez :
   ```
   pip install firebase-admin
   python backend/set_admin.py chemin/cle-compte-de-service.json votre.email@exemple.fr
   ```
3. Lancez SoftNest Admin, choisissez la clé, puis saisissez cette adresse e-mail : le programme vérifie le rôle `admin` côté serveur (custom claim) et refuse tout autre compte.
4. Retrait du rôle : même commande avec `--revoke`.

Sécurité : la clé de compte de service donne un accès complet au projet. Stockez-la uniquement sur le poste de l'administrateur, révoquez-la dans la console Google Cloud (IAM > Comptes de service > Clés) si elle fuit.
