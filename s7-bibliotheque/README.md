# Bibliothèque personnelle

## Description
Application mobile React Native permettant de gérer sa liste de lecture personnelle avec suivi du statut (à lire, en cours, terminé). Les données sont persistées localement avec SQLite et synchronisées via Firestore pour un accès multi-appareils.

## Architecture
```mermaid
flowchart TD
  S[Écrans src/app] --> H[Hooks src/features]
  H --> R[Dépôts src/db]
  H --> L[Services src/lib]
  R --> SQL[(SQLite)]
  L --> REST[API REST - Open Library]
  L --> FB[Firebase]
  FB --> FS[(Firestore)]
```

## Captures
À ajouter.

## Règles de sécurité
Voir [firestore.rules](firestore.rules) et [DATA-MODEL.md](DATA-MODEL.md).

## Configuration de Firebase
1. Copier `.env.example` vers `.env` et le remplir avec la configuration web du projet Firebase.
   `EXPO_PUBLIC_FIREBASE_DATABASE_ID` est le nom de la base Firestore (ici `default`) ; vide, il vaut `(default)`.
2. Activer la connexion par e-mail et mot de passe dans Authentication.
3. Créer la base Firestore et publier le contenu de `firestore.rules`.

Sans `.env`, l'application fonctionne avec SQLite uniquement.

## Version
Expo SDK 57. Sortie de `npx expo-doctor` : 21/21 checks passed.

## Limites connues
- En cas de modification du même livre sur deux appareils, le dernier envoi l'emporte
- L'écran de détail, les notes et le rappel quotidien ne sont pas encore réalisés
