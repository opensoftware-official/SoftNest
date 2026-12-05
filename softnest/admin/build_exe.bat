@echo off
pip install -r requirements.txt
pyinstaller --noconfirm --onefile --windowed --name SoftNestAdmin --collect-submodules firebase_admin --collect-submodules google.cloud softnest_admin.py
echo Executable : dist\SoftNestAdmin.exe  (ne contient AUCUNE cle Firebase)
