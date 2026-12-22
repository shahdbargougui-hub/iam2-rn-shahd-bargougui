# s5-offline-shop

Séance 05 - Offline-ready Shop (IAM2, React Native avec Expo)

## Auteur

Shahd Bargougui

## Ce qui est réalisé

- Copie de s3-mini-shop : catalogue DummyJSON, fiche produit, connexion, panier SQLite
- Cache des requêtes persisté dans AsyncStorage avec PersistQueryClientProvider (maxAge 24 h, buster), profil, panier et rappels exclus
- État du réseau avec NetInfo et onlineManager : bannière hors ligne, requêtes en pause, panier SQLite en networkMode always
- Retour au premier plan avec AppState et focusManager, âge des données affiché
- Commande envoyée à DummyJSON (écriture simulée) : mutation en pause hors ligne, reprise au retour du réseau
- Rappel local « Rappelle-moi dans 10 s » avec expo-notifications (canal Android, permission)
- Défi (rappel quotidien et écran « Mes rappels ») : fait

## Lancer le projet

1. npm install
2. npx expo start, puis scanner le QR code avec Expo Go
3. Parcourir le catalogue, appuyer sur r dans le terminal, puis activer le mode avion pour tester le hors ligne

## Captures d'écran

À ajouter depuis le téléphone : `screenshots/s5-offline.png` (catalogue en mode avion) et `screenshots/s5-reminder.png` (notification « Prix à vérifier »).

## Environnement

- Expo SDK : 57
- TanStack Query : 5.108.9
- Téléphone : à compléter
- Expo Go : à compléter

## Limites connues

- Une commande en attente est perdue si l'application est fermée avant le retour du réseau.
- Le cache persisté est ignoré après 24 h.
- Les notifications et la connexion (SecureStore) ne fonctionnent pas dans la version web.

## Sortie de npx expo-doctor

```text
Running 21 checks on your project...
21/21 checks passed. No issues detected!
```
