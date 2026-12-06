#!/usr/bin/env python3
"""Set or clear SoftNest software review badges using Firebase Admin SDK.

Examples:
  python backend/set_badges.py service-account.json SOFTWARE_ID --verified --security-verified
  python backend/set_badges.py service-account.json SOFTWARE_ID --clear-verified

This intentionally updates only the two review fields; it does not change publication status.
"""
import argparse
import firebase_admin
from firebase_admin import credentials, firestore


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("service_account", help="Path to the Firebase service-account JSON")
    parser.add_argument("software_id", help="Firestore document ID in the softwares collection")
    parser.add_argument("--verified", action="store_true", help="Mark the listing as reviewed by SoftNest")
    parser.add_argument("--security-verified", action="store_true", help="Mark a security review as completed")
    parser.add_argument("--clear-verified", action="store_true", help="Remove the listing review badge")
    parser.add_argument("--clear-security-verified", action="store_true", help="Remove the security review badge")
    args = parser.parse_args()

    if args.verified and args.clear_verified:
        parser.error("Choose either --verified or --clear-verified")
    if args.security_verified and args.clear_security_verified:
        parser.error("Choose either --security-verified or --clear-security-verified")
    if not any((args.verified, args.security_verified, args.clear_verified, args.clear_security_verified)):
        parser.error("Choose at least one badge option")

    firebase_admin.initialize_app(credentials.Certificate(args.service_account))
    db = firestore.client()
    reference = db.collection("softwares").document(args.software_id)
    if not reference.get().exists:
        parser.error(f"Software document not found: {args.software_id}")

    update = {}
    if args.verified or args.clear_verified:
        update["verified"] = args.verified
    if args.security_verified or args.clear_security_verified:
        update["security_verified"] = args.security_verified
    reference.update(update)
    print(f"Updated badge fields for software {args.software_id}: {', '.join(update)}")


if __name__ == "__main__":
    main()
