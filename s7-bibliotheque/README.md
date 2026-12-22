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
![Écran principal](docs/slice.png)

## Règles de sécurité
Voir DATA-MODEL.md.

## Version
Expo SDK 57. Sortie de `npx expo-doctor@latest` : (à compléter après lancement)

## Limites connues
- La synchronisation Firestore n'est pas encore implémentée
- La recherche Open Library sera ajoutée à l'étape suivante
