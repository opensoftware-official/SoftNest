#!/usr/bin/env python3
"""Donne (ou retire) le rôle administrateur à un compte. Usage :
   python set_admin.py cle-compte-de-service.json adresse@exemple.fr [--revoke]
Le compte doit s'être connecté au moins une fois sur le site. Le rôle est un custom claim Firebase Auth,
vérifié côté serveur ; aucune règle Firestore/Storage ne l'accorde au navigateur."""
import sys, firebase_admin
from firebase_admin import credentials, auth
if len(sys.argv) < 3: sys.exit(__doc__)
firebase_admin.initialize_app(credentials.Certificate(sys.argv[1]))
u = auth.get_user_by_email(sys.argv[2])
auth.set_custom_user_claims(u.uid, {**(u.custom_claims or {}), "admin": "--revoke" not in sys.argv})
print(("Rôle administrateur retiré : " if "--revoke" in sys.argv else "Rôle administrateur accordé : ") + u.email)
