# Cahier des Charges Détaillé — Application Mobile **Medika**

**Version du document :** 1.0  
**Date :** 20 décembre 2026  
**Référence applicative :** `medika` (`v1.0.0`)  
**Plateformes cibles :** Android (`com.medika.app`) & iOS (`com.medika.app`)  

---

## Table des matières

1. [Contexte, Objectifs et Périmètre](#1-contexte-objectifs-et-périmètre)
2. [Acteurs et Rôles](#2-acteurs-et-rôles)
3. [Architecture Technique et Pile Logicielle](#3-architecture-technique-et-pile-logicielle)
4. [Spécifications Fonctionnelles Détaillées](#4-spécifications-fonctionnelles-détaillées)
5. [Règles de Gestion Transversales](#5-règles-de-gestion-transversales)
6. [Modèle de Données, Persistance et Sécurité](#6-modèle-de-données-persistance-et-sécurité)
7. [Système de Notifications Locales](#7-système-de-notifications-locales)
8. [Interfaces Utilisateur, Ergonomie et Design System](#8-interfaces-utilisateur-ergonomie-et-design-system)
9. [Exigences Non Fonctionnelles](#9-exigences-non-fonctionnelles)
10. [Configuration, Exploitation et Déploiement](#10-configuration-exploitation-et-déploiement)
11. [Plan de Tests et Critères d'Acceptation](#11-plan-de-tests-et-critères-dacceptation)
12. [Limites Actuelles Constatées et Évolutions Envisageables](#12-limites-actuelles-constatées-et-évolutions-envisageables)

---

## 1. Contexte, Objectifs et Périmètre

### 1.1 Contexte et problématique
La non-observance thérapeutique (oublis de prise, confusion sur les créneaux horaires ou méconnaissance des avertissements d'un médicament) constitue un facteur majeur de perte d'efficacité des traitements chroniques ou ponctuels. Les patients suivant plusieurs prescriptions quotidiennes ont besoin d'un outil mobile simple, lisible et fiable, capable de fonctionner même sans connexion internet permanente pour l'affichage du planning journalier et le déclenchement des rappels.

### 1.2 Objectifs du projet
L'application **Medika** vise à fournir un assistant personnel de suivi médicamenteux répondant aux objectifs suivants :
- **Planification structurée :** enregistrer chaque traitement (nom, dosage, fréquences quotidiennes, période de prise, notes) et générer automatiquement le calendrier détaillé des prises.
- **Suivi quotidien immédiat :** visualiser en un coup d'œil les doses du jour, leur état (`Pending`, `Taken`, `Missed`) et valider une prise en un geste.
- **Rappels locaux fiables :** déclencher des notifications locales à l'heure prévue, même lorsque l'application est fermée ou hors ligne.
- **Mesure de l'observance :** restituer un historique hebdomadaire agrégé sur 8 semaines et le journal des prises récentes.
- **Information médicamenteuse :** permettre la consultation rapide des indications et avertissements officiels via la base publique **openFDA**.
- **Accessibilité visuelle et tactile :** proposer une interface haute lisibilité (grands caractères, cibles tactiles ≥ 56 px, contrastes marqués, retour visuel positif via animations Lottie).

### 1.3 Périmètre fonctionnel (Version 1.0)
| Inclus dans le périmètre V1 | Hors périmètre V1 (constaté) |
| :--- | :--- |
| Authentification Email / Mot de passe via Firebase Auth | Connexion OAuth (Google, Apple) ou biométrique |
| Sauvegarde cloud des traitements (collection `medications` Firestore) | Synchronisation cloud de l'historique des prises (`doses`) |
| Stockage local SQLite (`medika.db`) des traitements et prises | Modification d'un médicament existant (création/suppression uniquement) |
| Rappels locaux programmés (`expo-notifications`, fenêtre de 60 doses) | Notifications push distantes (FCM) ou rappels multi-profils |
| Recherche de notices de marque via l'API openFDA (`brand_name`) | Recherche par nom générique, code-barres ou base française/locale |
| Suivi d'observance sur les 8 dernières semaines | Export PDF/CSV ou partage avec un médecin/proche |
| Jeu de données de démonstration (dev & script CLI `seed`) | Support tablette iOS (`supportsTablet: false`) et mode sombre |

---

## 2. Acteurs et Rôles

| Acteur | Description | Droits et interactions principales |
| :--- | :--- | :--- |
| **Patient / Utilisateur authentifié** | Utilisateur final de l'application mobile. | Crée un compte ou se connecte ; gère ses propres médicaments ; valide ses prises du jour ; consulte son historique d'observance ; recherche des notices openFDA ; active/gère les rappels locaux ; se déconnecte. |
| **Administrateur / Opérateur technique** | Développeur ou mainteneur du backend Firebase. | Déploie les règles de sécurité Firestore (`npm run deploy:rules`) et exécute le script de peuplement initial (`npm run seed`) via un compte de service Firebase Admin. |
| **Système externe — Firebase** | Infrastructure BaaS Google. | Gère l'identité (`Firebase Auth`) et la persistance cloud des prescriptions (`Cloud Firestore`). |
| **Système externe — openFDA** | API publique de la FDA américaine. | Fournit les fiches d'étiquetage des médicaments (`purpose`, `warnings`, `generic_name`). |

---

## 3. Architecture Technique et Pile Logicielle

### 3.1 Architecture globale
L'application adopte une architecture **Local-First hybride** :
1. **Couche Présentation (UI)** : Écrans gérés par `expo-router` (navigation par pile racine + barre à 5 onglets) et composants réutilisables.
2. **Couche État & Cache** : `@tanstack/react-query` orchestre les lectures SQLite et les appels réseau openFDA, ainsi que l'invalidation réactive après mutation.
3. **Couche Métier (`services/`)** : Centralise l'authentification, le calcul des créneaux de doses, l'orchestration CRUD hybride (SQLite + Firestore) et la planification des notifications.
4. **Couche Persistance Locale (`db/`)** : Base relationnelle `expo-sqlite` (`medika.db`) contenant les tables `medications` et `doses`.
5. **Couche Services Distants** : Firebase Auth (persistance locale via `AsyncStorage`), Cloud Firestore, API REST HTTPS openFDA.

```mermaid
flowchart TB
    User["Patient (Android / iOS)"] --> UI["Couche UI - Expo Router & Composants"]
    UI --> RQ["TanStack React Query (Cache & Mutations)"]
    UI --> AuthCtx["AuthProvider (useAuthUser)"]

    RQ --> MedSvc["services/medicationService.ts"]
    RQ --> ApiSvc["services/api.ts"]
    AuthCtx --> AuthSvc["services/auth.ts"]

    MedSvc --> DB["SQLite Local (medika.db)"]
    MedSvc --> Notif["expo-notifications (Rappels locaux)"]
    MedSvc --> Firestore["Cloud Firestore (collection medications)"]
    AuthSvc --> FBAuth["Firebase Auth + AsyncStorage"]
    AuthSvc --> DB
    AuthSvc --> Notif
    ApiSvc --> OpenFDA["API openFDA (drug/label.json)"]
```

### 3.2 Pile technologique (dépendances exactes)

| Catégorie | Technologie / Package | Version (`package.json`) | Rôle |
| :--- | :--- | :--- | :--- |
| Framework Mobile | `expo` / `react-native` / `react` | `~58.1.3` / `0.88.2` / `19.3.0` | Socle applicatif natif multiplateforme |
| Langage | `typescript` | `~6.0.3` | Typage statique strict (`"strict": true`) |
| Navigation | `expo-router`, `react-native-screens`, `react-native-safe-area-context` | `~58.1.0`, `~4.31.0`, `~5.11.1` | Routage par fichiers (`app/`) et barre d'onglets |
| Base locale | `expo-sqlite` | `~58.0.19` | Stockage relationnel hors ligne (`medika.db`) |
| Backend Cloud | `firebase` | `^13.5.1` | Authentification et synchronisation Firestore |
| Persistance session | `@react-native-async-storage/async-storage` | `2.2.0` | Persistance de session Firebase Auth sur mobile |
| Gestion asynchrone | `@tanstack/react-query` | `^5.108.7` | Cache des requêtes SQLite et API openFDA |
| Notifications | `expo-notifications` | `~58.1.11` | Planification et annulation d'alertes locales |
| Animations & Icônes | `lottie-react-native`, `@expo/vector-icons` | `~7.5.0`, `^15.0.2` | Animations vectorielles JSON et icônes `Ionicons` |
| Outillage & Seed | `firebase-admin`, `firebase-tools`, `tsx`, `dotenv` | `^14.6.0`, `^15.40.0`, `^4.23.16`, `^18.0.10` | Script d'amorçage Firestore et déploiement des règles |

### 3.3 Organisation du code source
- `app/` : Routes `expo-router` (`_layout.tsx`, `login.tsx`, `(tabs)/_layout.tsx`, `index.tsx`, `add.tsx`, `search.tsx`, `history.tsx`, `settings.tsx`).
- `components/` : Briques UI (`AppButton.tsx`, `Card.tsx`, `DoseItem.tsx`, `EmptyState.tsx`, `Field.tsx`, `SuccessOverlay.tsx`).
- `db/` : Connexion SQLite (`index.ts`), migrations (`migrations.ts`), DAO (`medications.ts`, `doses.ts`), types (`types.ts`).
- `hooks/` : Hooks transverses (`useAuthUser.tsx`, `useQueries.ts`, `useDrugSearch.ts`, `useDebouncedValue.ts`).
- `services/` : Logique métier (`auth.ts`, `firebase.ts`, `medicationService.ts`, `doseSlots.ts`, `notifications.ts`, `api.ts`, `dates.ts`, `devData.ts`, `sampleMedications.ts`).
- `theme/` : Tokens visuels (`index.ts`).
- `assets/` : Icônes applicatives et animations Lottie (`pill.json`, `empty.json`, `success.json`).
- `scripts/` : Script de seeding administrateur (`seed.ts`).

---

## 4. Spécifications Fonctionnelles Détaillées

### 4.1 EF-01 — Authentification et Portail d'Accès (`app/_layout.tsx`, `app/login.tsx`)

#### Description
Contrôle l'accès à l'application via un écran de garde (`AuthGate`) et un formulaire unique permettant soit la connexion (`Sign in`), soit la création de compte (`Create account`).

#### Cinématique de démarrage (`AuthGate`)
1. À l'ouverture de l'app, initialisation asynchrone de SQLite (`getDatabase()`) et du canal de notification Android (`prepareNotificationChannel()`), en parallèle de l'abonnement `watchAuth` (`onAuthStateChanged`).
2. Tant que l'état Auth ou la base locale ne sont pas prêts (`!ready || !databaseReady`), affichage d'un indicateur de chargement centré sur fond `#E8F6F3`.
3. Une fois prêts :
   - Utilisateur non connecté hors `/login` → redirection forcée (`router.replace('/login')`).
   - Utilisateur connecté sur `/login` → redirection vers la racine des onglets (`router.replace('/')`).
4. Dès que l'utilisateur est authentifié et la base prête : appel automatique à `pullMedications(user.uid)`, suivi de `scheduleUpcomingReminders()`, puis invalidation globale du cache React Query.

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant App as AuthGate (_layout.tsx)
    participant DB as SQLite (medika.db)
    participant FBA as Firebase Auth
    participant FDB as Cloud Firestore
    participant Notif as expo-notifications

    App->>DB: getDatabase() + migrations
    App->>Notif: prepareNotificationChannel()
    App->>FBA: onAuthStateChanged()
    alt Non authentifié
        App-->>U: Redirection vers /login
        U->>FBA: signInWithEmailAndPassword / createUserWithEmailAndPassword
        FBA-->>App: User authentifié
    end
    App->>FDB: pullMedications(user.uid)
    FDB-->>DB: Insertion des médicaments absents + génération des doses
    App->>DB: listUpcomingPendingDoses(now, 60)
    App->>Notif: scheduleDoseReminder() pour chaque dose
    App-->>U: Accès à l'écran Today (/)
```

#### Règles de validation et erreurs (`login.tsx`)
- **Email** : obligatoire, doit contenir `@` (erreur locale : `"Enter a valid email address."`). Nettoyé par `.trim()` à l'envoi.
- **Mot de passe** : minimum 6 caractères (erreur locale : `"Use at least 6 characters for the password."`).
- **Codes d'erreur Firebase traduits** :
  - `auth/invalid-email` → `"The email address is not valid."`
  - `auth/missing-password` → `"Enter your password."`
  - `auth/weak-password` → `"Use at least 6 characters for the password."`
  - `auth/email-already-in-use` → `"An account already exists for this email."`
  - `auth/invalid-credential` → `"Email or password is incorrect."`
  - `auth/network-request-failed` → `"No connection. Try again when you are online."`
  - Tout autre code → `"Something went wrong. Try again."`

---

### 4.2 EF-02 — Suivi Quotidien des Prises / « Today » (`app/(tabs)/index.tsx`)

#### Description
Écran d'accueil post-connexion présentant le planning médicamenteux de la journée calendaire courante (`00:00` à `24:00` heure locale).

#### Comportement détaillé
1. **En-tête de date** : affiche la date du jour au format long localisé (`weekday: 'long', day: 'numeric', month: 'long'`).
2. **Cas aucun médicament enregistré** (`medications.data?.length === 0`) : affiche le composant `EmptyState` avec l'animation `empty.json`, le titre `"No medications yet"`, le message `"Add a medication and its times. Reminders are set for each dose."` et un bouton `"Add medication"` redirigeant vers l'onglet `/add`.
3. **Carte de progression du jour** : affiche le ratio `X of Y` et le libellé `"doses taken today"`, où `X` est le nombre de doses du jour au statut `'taken'` et `Y` le total des doses planifiées sur la journée.
4. **Liste des doses du jour (`DoseItem`)** :
   - Avant chaque lecture (`useTodayDoses`), exécution de `expireMissedDoses()` pour basculer à `'missed'` toute dose `'pending'` dépassée de plus de 2 heures.
   - Chaque ligne affiche une barre verticale colorée selon le statut, l'heure formatée (`HH:MM`), le nom + dosage, et un badge (`Pending`, `Taken`, `Missed`).
   - Si le patient a des médicaments mais aucune dose sur la journée courante (ex. traitement futur ou terminé), affichage de `"No doses scheduled for today."`.
5. **Validation d'une prise (`completeDose`)** :
   - Toute dose dont le statut est différent de `'taken'` (`pending` ou `missed`) est interactive (cliquable, désactivée pendant une mutation en cours).
   - Un appui met à jour la ligne SQLite (`status = 'taken'`, `takenAt = ISO timestamp`), annule la notification locale correspondante (`cancelDoseReminder`), rafraîchit la requête `doses` et affiche l'animation `SuccessOverlay` (`success.json`, lecture unique).
6. **Actualisation manuelle** : geste *Pull-to-refresh* (`RefreshControl`) invalidant les clés `medications` et `doses`.

---

### 4.3 EF-03 — Ajout et Gestion des Traitements (`app/(tabs)/add.tsx`)

#### Description
Permet au patient de créer de nouveaux traitements récurrents quotidiens et de consulter ou supprimer ses traitements enregistrés.

#### Formulaire de création et validations
| Champ | Type UI | Valeur par défaut | Règle de validation |
| :--- | :--- | :--- | :--- |
| `Medication name` | Texte libre | `""` | Obligatoire après `.trim()` (`"Enter the medication name."`) ; max 120 car. côté Firestore |
| `Dosage` | Texte libre | `""` | Obligatoire après `.trim()` (`"Enter the dosage, for example 500 mg."`) ; max 60 car. côté Firestore |
| `Times per day` | Stepper `-` / `+` | `1` (`['08:00']`) | Entier borné entre `1` et `6` (`maxTimesPerDay = 6`). Pré-remplissage depuis `['08:00', '13:00', '20:00', '09:00', '18:00', '22:00']` |
| `Dose N time` | Texte `maxLength=5` | Heure du slot | Format strict 24h `HH:MM` (`/^([01]\d\|2[0-3]):[0-5]\d$/`, erreur `"Use 24-hour time, for example 08:00."`) |
| `Start date` | Texte `YYYY-MM-DD` | Date du jour | Format `YYYY-MM-DD` et date valide (`"Use the format 2026-12-31."`) |
| `End date` | Texte `YYYY-MM-DD` | `J + 29` (30 jours) | Format `YYYY-MM-DD`, date valide, et `endDate >= startDate` (`"The end date is before the start date."`) |
| `Notes` | Texte multiligne | `""` | Optionnel |

#### Workflow d'enregistrement (`saveMedication`)
1. Validation client ; arrêt si au moins une erreur.
2. Demande de permission de notifications (`requestNotificationPermission()`).
3. Tri chronologique croissant des heures (`[...draft.times].sort()`).
4. Génération d'un identifiant unique (`createId()`) et création de l'enregistrement `medications` dans SQLite.
5. Génération et insertion transactionnelle des créneaux `doses` dans SQLite via `buildDoseSlots()`.
6. Envoi asynchrone non bloquant vers Firestore (`pushMedication(medication, userId)`).
7. Reprogrammation des rappels locaux (`scheduleUpcomingReminders()`).
8. Réinitialisation du formulaire aux valeurs par défaut, invalidation des caches `medications` et `doses`, et affichage d'une notice adaptée à l'autorisation ou non des notifications.

#### Consultation et suppression (« Your medications »)
- Liste triée alphabétiquement par nom (`ORDER BY name`).
- Chaque carte affiche : `name dosage`, `times.join(', ') · startDate to endDate`, et `notes` si non vide.
- Le bouton `Delete` déclenche une confirmation modale (`Alert.alert`) puis exécute `removeMedication(id)` :
  1. Récupération des `dose.id` liés et annulation de chaque notification planifiée.
  2. Suppression SQLite (`DELETE FROM medications WHERE id = ?`, entraînant la suppression en cascade des doses associées).
  3. Suppression Firestore asynchrone (`deleteDoc`).

---

### 4.4 EF-04 — Recherche de Médicaments openFDA (`app/(tabs)/search.tsx`)

#### Description
Outil de consultation informative permettant de rechercher un médicament par son nom commercial (*brand name*) auprès de l'API publique **openFDA**.

#### Comportement détaillé
1. Saisie dans le champ `Brand name` (auto-capitalisation par mot, sans autocorrection).
2. **Temporisation (debounce) :** `450 ms` avant déclenchement de la recherche.
3. **Seuil minimum** : la requête ne part que si `term.trim().length >= 2` ; en deçà, affichage d'un message d'aide.
4. **Appel API (`services/api.ts`)** :
   - Nettoyage des guillemets `"` dans le terme saisi.
   - Requête GET : `https://api.fda.gov/drug/label.json?search=openfda.brand_name:"<terme>"&limit=5`.
   - Mise en cache React Query : `staleTime = 30 min`, `gcTime = 60 min`.
5. **États de retour** :
   - *Chargement* : spinner + libellé `"Searching"`.
   - *Erreur réseau / HTTP ≠ 404* : carte d'erreur rouge avec bouton `"Try again"` (`search.refetch()`).
   - *HTTP 404 ou liste vide* : message `"No label found for \"<terme>\"."`.
   - *Résultats (1 à 5 fiches)* : affichage du `brandName` (fallback `'Unnamed label'`), `genericName` (capitalisé si présent), `Purpose` (fallback `indications_and_usage` puis `'No purpose listed.'`), `Warnings` (fallback `boxed_warning` puis `'No warnings listed.'`). Les textes `Purpose` et `Warnings` sont tronqués à `420` caractères suivis de `...`.
6. **Mention légale** : affichage en pied de liste de `"Source: openFDA drug labels. Confirm any change with your pharmacist or doctor."`.

---

### 4.5 EF-05 — Historique et Suivi d'Observance (`app/(tabs)/history.tsx`)

#### Description
Présente l'évolution hebdomadaire du taux de prise sur les 8 dernières semaines ainsi qu'un journal des prises passées récentes.

#### Règles de calcul
1. **Fenêtre d'analyse** : `weekCount = 8` semaines. Point de départ calculé via `addDays(weekStart(now), -7 * (8 - 1))`, où `weekStart` ramène au **lundi** de la semaine (`(day.getDay() + 6) % 7`) jusqu'à `now`.
2. **Actualisation des oublis** : exécution préalable de `expireMissedDoses(now)` pour convertir les doses en retard > 2h en `'missed'`.
3. **Agrégation hebdomadaire (« Adherence per week »)** :
   - Seules les doses ayant le statut `'taken'` ou `'missed'` sont comptabilisées (`pending` ignorées).
   - Pour chaque semaine active, calcul du pourcentage : $\text{Taux (\%)} = \text{round}\left(\frac{\text{taken}}{\text{taken} + \text{missed}} \times 100\right)$
   - Tri des cartes de la semaine la plus récente à la plus ancienne, avec barre de progression verte (`#3DA35D`) et libellé `X taken, Y missed`.
4. **Journal détaillé (« Recent doses »)** :
   - Affiche jusqu'aux **30** dernières doses passées (`status !== 'pending'`), triées de la plus récente à la plus ancienne, avec pastille de couleur, nom/dosage, date courte + heure et libellé `Taken` / `Missed`.
5. **État vide** : si aucune semaine ne contient de dose passée, affichage de `"No past doses yet. Results appear once doses are due."`.

---

### 4.6 EF-06 — Paramètres, Permissions et Données de Démonstration (`app/(tabs)/settings.tsx`)

#### Description
Regroupe les informations de compte, la gestion des autorisations de notifications, les utilitaires développeur et la déconnexion.

#### Fonctionnalités
- **Account** : affiche l'adresse email du compte Firebase authentifié (`user?.email`).
- **Reminders** : bouton `"Allow notifications"` sollicitant `requestNotificationPermission()`. Si l'autorisation est accordée, exécute immédiatement `scheduleUpcomingReminders()` et affiche `"Reminders are on."` ; sinon invite à activer les notifications dans les réglages système.
- **Development (`__DEV__` uniquement)** : carte visible exclusivement en mode développement avec bouton `"Load sample data"` (`services/devData.ts`). Insère 5 médicaments (`Metformin`, `Lisinopril`, `Atorvastatin`, `Levothyroxine`, `Amlodipine`) avec identifiants `dev-1` à `dev-5` sur la période `J-14` à `J+6` ; les doses antérieures à `now` sont marquées `'missed'` si `(slotIndex + index) % 4 === 0`, sinon `'taken'`.
- **Log out** : bouton rouge ouvrant une alerte de confirmation précisant que les données locales seront effacées puis restaurées à la prochaine connexion, suivie de `cancelAllReminders()` → `clearMedications()` → `signOut(auth)`.

---

## 5. Règles de Gestion Transversales

| ID | Règle de gestion | Implémentation de référence |
| :--- | :--- | :--- |
| **RG-01** | **Unicité et déterminisme des doses** : chaque dose possède une clé primaire `${medicationId}_${scheduledAt}` afin d'éviter tout doublon lors d'insertions répétées (`INSERT OR IGNORE`). | `services/doseSlots.ts`, `db/doses.ts` |
| **RG-02** | **Plafond de génération calendaire** : la génération des créneaux d'un médicament est bornée à `366` jours maximum à partir de `startDate`, même si `endDate` est plus éloignée. | `services/doseSlots.ts` (`maxDays = 366`) |
| **RG-03** | **Délai d'expiration d'une prise** : une dose `'pending'` bascule automatiquement à `'missed'` dès que l'heure courante dépasse `scheduledAt + 2 heures` (`7 200 000 ms`). | `db/doses.ts` (`missedAfterMs`) |
| **RG-04** | **Rattrapage d'une dose manquée** : l'utilisateur peut toujours marquer `'taken'` une dose affichée `'missed'` dans l'écran du jour (`dose.status !== 'taken'`). | `components/DoseItem.tsx` |
| **RG-05** | **Plafond des notifications planifiées** : seules les `60` prochaines doses `'pending'` futures sont planifiées à la fois pour respecter la limite iOS de 64 notifications locales par app. | `services/medicationService.ts` (`reminderWindow = 60`) |
| **RG-06** | **Résilience hors-ligne (écriture locale prioritaire)** : l'ajout et la suppression de médicaments écrivent d'abord en SQLite ; les opérations Firestore associées sont non bloquantes (`void ...` avec `console.warn` en cas d'échec). | `services/medicationService.ts` |
| **RG-07** | **Récupération au login (pull non destructif)** : `pullMedications` n'importe depuis Firestore que les médicaments absents de la table locale (`!known.has(item.id)`), puis reconstruit leurs créneaux locaux (statuts initialisés à `'pending'`, puis expirés à la lecture si > 2h). | `services/medicationService.ts` |
| **RG-08** | **Suppression en cascade et nettoyage** : la suppression d'un médicament efface ses rappels planifiés, supprime la ligne `medications` (cascade SQLite sur `doses`) et demande la suppression Firestore. | `services/medicationService.ts`, `db/migrations.ts` |
| **RG-09** | **Étanchéité multi-comptes sur un même appareil** : lors de la déconnexion, tous les rappels et toute la base locale des médicaments/doses sont purgés avant `signOut`. | `services/auth.ts` |
| **RG-10** | **Contrôle de cohérence côté serveur** : Firestore rejette toute écriture non authentifiée, appartenant à un autre `uid`, ou ne respectant pas les types et bornes (`name` 1–120, `dosage` ≤ 60, `times` 1–12). | `firestore.rules` |

---

## 6. Modèle de Données, Persistance et Sécurité

### 6.1 Modèle Conceptuel des Données

```mermaid
erDiagram
    FIREBASE_USER ||--o{ MEDICATION : "possede (userId)"
    MEDICATION ||--|{ DOSE : "genere (ON DELETE CASCADE)"
    MEDICATION }o..o{ OPENFDA_DRUG_LABEL : "consultation informative"

    FIREBASE_USER {
        string uid PK
        string email
    }
    MEDICATION {
        string id PK
        string name
        string dosage
        string_list times
        string startDate
        string endDate
        string notes
        string createdAt
    }
    DOSE {
        string id PK
        string medicationId FK
        string scheduledAt
        string status "pending | taken | missed"
        string takenAt "nullable"
        string note "nullable (migration v2)"
    }
    OPENFDA_DRUG_LABEL {
        string id
        string brandName
        string genericName
        string purpose
        string warnings
    }
```

### 6.2 Base de données SQLite locale (`medika.db`)

L'initialisation exécute `PRAGMA foreign_keys = ON;` et applique les migrations incrémentales contrôlées par `PRAGMA user_version` à l'intérieur de transactions (`withTransactionAsync`).

- **Migration v1** :
  - Table `medications` :
    - `id` `TEXT PRIMARY KEY NOT NULL`
    - `name` `TEXT NOT NULL`
    - `dosage` `TEXT NOT NULL`
    - `times` `TEXT NOT NULL` (tableau JSON sérialisé, ex. `'["08:00","20:00"]'`)
    - `startDate` `TEXT NOT NULL` (`YYYY-MM-DD`)
    - `endDate` `TEXT NOT NULL` (`YYYY-MM-DD`)
    - `notes` `TEXT NOT NULL DEFAULT ''`
    - `createdAt` `TEXT NOT NULL` (ISO 8601)
  - Table `doses` :
    - `id` `TEXT PRIMARY KEY NOT NULL` (`${medicationId}_${scheduledAt}`)
    - `medicationId` `TEXT NOT NULL REFERENCES medications(id) ON DELETE CASCADE`
    - `scheduledAt` `TEXT NOT NULL` (ISO 8601)
    - `status` `TEXT NOT NULL DEFAULT 'pending'` (`'pending' | 'taken' | 'missed'`)
    - `takenAt` `TEXT` (nullable, ISO 8601)
  - Index : `idx_doses_scheduled` sur `doses (scheduledAt)`.
- **Migration v2** :
  - `ALTER TABLE doses ADD COLUMN note TEXT;` (colonne exposée dans le type `DoseWithMedication`, prête pour une exploitation UI ultérieure).

### 6.3 Base Cloud Firestore et règles de sécurité (`firestore.rules`)

- **Collection unique autorisée :** `medications/{medicationId}`
  - Champs stockés : `userId` (`string`), `name` (`string`), `dosage` (`string`), `times` (`string[]`), `startDate` (`string`), `endDate` (`string`), `notes` (`string`), `createdAt` (`serverTimestamp()`).
- **Politique d'accès (`rules_version = '2'`)** :
  - `read` : autorisé uniquement si `request.auth != null && resource.data.userId == request.auth.uid`.
  - `create` : autorisé uniquement si `owns(request.resource.data)` et `validMedication(request.resource.data)`.
  - `update` : autorisé uniquement si propriété avant et après mise à jour et `validMedication(request.resource.data)`.
  - `delete` : autorisé uniquement si `owns(resource.data)`.
  - Tout autre chemin (`/{document=**}`) : `allow read, write: if false;`.
- **Contraintes de `validMedication(data)`** :
  - Champs obligatoires : `['userId', 'name', 'dosage', 'times', 'startDate', 'endDate']`.
  - `name` : chaîne non vide, taille `≤ 120`.
  - `dosage` : chaîne, taille `≤ 60`.
  - `times` : liste non vide, taille `≤ 12`.
  - `startDate`, `endDate` : chaînes de caractères.
- **Index (`firestore.indexes.json`)** : aucun index composite personnalisé défini (`indexes: []`).

### 6.4 Contrats de types principaux (`db/types.ts`, `services/api.ts`)
- `DoseStatus = 'pending' | 'taken' | 'missed'`
- `MedicationInput` : `{ name, dosage, times, startDate, endDate, notes }`
- `Medication` : `MedicationInput & { id: string }`
- `DoseInsert` : `{ id, medicationId, scheduledAt, status, takenAt }`
- `DoseWithMedication` : `{ id, medicationId, scheduledAt, status, takenAt, note, name, dosage }`
- `DrugLabel` : `{ id, brandName, genericName, purpose, warnings }`

---

## 7. Système de Notifications Locales

Implémenté dans `services/notifications.ts` et `services/medicationService.ts` via `expo-notifications`.

### 7.1 Configuration plateforme
- **Comportement au premier plan (`setNotificationHandler`)** : `shouldShowBanner: true`, `shouldShowList: true`, `shouldPlaySound: true`, `shouldSetBadge: false`.
- **Canal Android (`prepareNotificationChannel`)** :
  - Identifiant : `'dose-reminders'`
  - Nom affiché : `'Dose reminders'`
  - Importance : `AndroidImportance.HIGH`
  - Vibration : `[0, 250, 250, 250]`
  - Couleur voyant : `'#0E9AA7'`
- **Permissions iOS** : demande `allowAlert: true`, `allowSound: true`, `allowBadge: false`. Si `canAskAgain` vaut `false`, l'application ne redemande pas la permission système.

### 7.2 Planification et cycle de vie
- **Déclencheur** : `SchedulableTriggerInputTypes.DATE` sur la date exacte `new Date(dose.scheduledAt)` et le canal `'dose-reminders'`.
- **Identifiant système** : `identifier = dose.id`, garantissant l'idempotence (annulation préalable avant replanification) et la suppression ciblée.
- **Contenu de la notification** :
  - `title` : ``Time for ${dose.name}``
  - `body` : ``Take ${dose.dosage} now.``
  - `data` : `{ doseId: dose.id }`
- **Déclencheurs de planification / annulation** :
  - Au login / démarrage (`AuthGate`) → `scheduleUpcomingReminders()` (jusqu'à 60 doses).
  - À l'ajout d'un médicament (`saveMedication`) → `scheduleUpcomingReminders()`.
  - Dans les paramètres (`allowNotifications`) → `scheduleUpcomingReminders()`.
  - À la prise d'une dose (`completeDose`) → `cancelDoseReminder(doseId)`.
  - À la suppression d'un médicament (`removeMedication`) → annulation de toutes ses doses.
  - À la déconnexion (`logOut`) → `cancelAllReminders()`.

---

## 8. Interfaces Utilisateur, Ergonomie et Design System

### 8.1 Arborescence de navigation
- **Écran hors session** : `/login` (`app/login.tsx`, en-tête masqué).
- **Navigateur principal par onglets** (`app/(tabs)/_layout.tsx`, hauteur barre `66px`, fond `#FFFFFF`, actif `#0E9AA7`, inactif `#6B7C8C`) :
  1. `index` — Onglet `Today` (`today-outline`)
  2. `add` — Onglet `Add` / En-tête `Add medication` (`add-circle-outline`)
  3. `search` — Onglet `Search` / En-tête `Drug search` (`search-outline`)
  4. `history` — Onglet `History` (`bar-chart-outline`)
  5. `settings` — Onglet `Settings` (`settings-outline`)

### 8.2 Charte graphique (`theme/index.ts`)

| Token | Valeur | Usage |
| :--- | :--- | :--- |
| `colors.primary` | `#0E9AA7` | Couleur principale (boutons, onglet actif, accent) |
| `colors.primaryDeep` | `#086375` | Titres de marque, boutons contour, sous-titres forts |
| `colors.background` | `#E8F6F3` | Arrière-plan général des écrans |
| `colors.surface` | `#FFFFFF` | Cartes, champs de saisie, barre d'onglets |
| `colors.border` | `#CFE6E1` | Bordures de cartes et champs |
| `colors.taken` | `#3DA35D` | Statut prise effectuée & barre d'observance |
| `colors.missed` | `#E4572E` | Statut prise manquée, erreurs, bouton destructif |
| `colors.pending` | `#F2A541` | Statut prise en attente |
| `colors.text` | `#1F2D3A` | Texte principal (et texte sur badge `Pending`) |
| `colors.textMuted` | `#6B7C8C` | Légendes et textes secondaires |

- **Typographie** : `title` (28px, bold), `heading` (21px, semibold), `body` (18px, regular), `label` (17px, semibold), `caption` (15px, regular).
- **Dimensions ergonomiques** : `touch.min = 56px` (boutons, champs `Field`, boutons stepper), lignes de dose `minHeight: 76px`, rayons `sm: 10`, `md: 16`, `lg: 24`, `pill: 999`.

### 8.3 Composants UI partagés (`components/`)
- `AppButton` : bouton accessible (`accessibilityRole="button"`, état `disabled`/`loading` avec `ActivityIndicator`), 3 variantes (`primary`, `outline`, `danger`).
- `Card` : conteneur blanc bordé (`#CFE6E1`), ombre portée légère.
- `DoseItem` : ligne de prise avec barre latérale colorée, accessibilité ScreenReader détaillée (`accessibilityLabel`), badge de statut.
- `Field` : champ labellisé avec bordure rouge et message d'erreur sous le champ si invalide.
- `EmptyState` : animation Lottie `empty.json` (200×200), titre, message et action optionnelle.
- `SuccessOverlay` : calque plein écran non bloquant (`pointerEvents="none"`) affichant `success.json` (200×200) à la validation d'une dose.

---

## 9. Exigences Non Fonctionnelles

### 9.1 Sécurité et confidentialité
- **Authentification** : mots de passe gérés exclusivement par Firebase Authentication (jamais stockés dans SQLite ni dans les préférences applicatives en clair).
- **Isolation des données cloud** : règles Firestore strictes vérifiant l'égalité `data.userId == request.auth.uid` sur toute opération.
- **Clés de configuration** : séparation entre variables publiques client `EXPO_PUBLIC_FIREBASE_*` et clé secrète de service (`FIREBASE_SERVICE_ACCOUNT_PATH`) réservée au script CLI local hors bundle mobile ; `.env` exclu du suivi via `.gitignore`.
- **Nettoyage local** : purge complète de `medications` et `doses` locaux à la déconnexion.

### 9.2 Performance et résilience
- **Fonctionnement hors ligne** : la consultation des doses du jour, la validation des prises, l'historique d'observance et la création/suppression locale fonctionnent sans connexion réseau grâce à SQLite et au déclenchement asynchrone non bloquant vers Firestore.
- **Optimisation réseau openFDA** : temporisation de 450 ms et mise en cache mémoire de 30 minutes (`staleTime`) réduisant le nombre de requêtes HTTP.
- **Transactions SQLite** : insertion en lot des doses (`insertDoses`) et migrations de schéma encapsulées dans `withTransactionAsync`.

### 9.3 Ergonomie et accessibilité
- Orientation verrouillée en mode **portrait** et thème **clair** (`userInterfaceStyle: "light"`).
- Cibles tactiles généreuses (`≥ 56 px`) et polices élargies (`17–28 px`) adaptées à une manipulation rapide ou par des patients ayant des troubles visuels modérés.
- Attributs d'accessibilité (`accessibilityRole`, `accessibilityState`, `accessibilityLabel`) présents sur `AppButton`, `DoseItem` et les boutons du stepper.

### 9.4 Maintenabilité
- Code TypeScript strict (`tsc --noEmit`) sans `any` implicite, séparation claire entre couche UI (`app/`, `components/`), hooks (`hooks/`), persistance (`db/`) et services (`services/`).

---

## 10. Configuration, Exploitation et Déploiement

### 10.1 Variables d'environnement (`.env.example`)
- **Application mobile (`EXPO_PUBLIC_*`)** :
  - `EXPO_PUBLIC_FIREBASE_API_KEY`
  - `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`
  - `EXPO_PUBLIC_FIREBASE_PROJECT_ID`
  - `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`
  - `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
  - `EXPO_PUBLIC_FIREBASE_APP_ID`
- **Administration / Seeding (`scripts/seed.ts`)** :
  - `FIREBASE_SERVICE_ACCOUNT_PATH` (défaut `./serviceAccountKey.json`)
  - `SEED_USER_EMAIL`
  - `SEED_USER_PASSWORD`

### 10.2 Commandes d'exploitation (`package.json`)
| Commande | Action |
| :--- | :--- |
| `npm run start` | Démarre le serveur Metro Expo |
| `npm run android` / `npm run ios` | Lance l'application sur émulateur ou appareil Android / iOS |
| `npm run typecheck` | Vérifie la validité TypeScript (`tsc --noEmit`) |
| `npm run seed` | Exécute `scripts/seed.ts` : crée/récupère le compte test (`emailVerified: true`) et écrit les 5 médicaments exemples sur 30 jours dans Firestore |
| `npm run deploy:rules` | Déploie `firestore.rules` sur le projet Firebase configuré (`.firebaserc` : `bestie-ala`) |

---

## 11. Plan de Tests et Critères d'Acceptation

| ID Test | Scénario | Données / Actions | Résultat attendu |
| :--- | :--- | :--- | :--- |
| **CT-01** | Inscription / Connexion invalide | Email sans `@` ou mot de passe < 6 car. | Blocage avant appel Firebase et affichage du message d'erreur approprié. |
| **CT-02** | Connexion et synchronisation initiale | Connexion avec un compte contenant des médicaments Firestore. | Redirection vers `/`, importation des médicaments absents en SQLite, création des créneaux et planification des rappels (max 60). |
| **CT-03** | Ajout de médicament valide | Nom `Metformin`, dosage `500 mg`, 2 prises (`08:00`, `20:00`), `startDate <= endDate`. | Enregistrement SQLite, création des doses, tentative sync Firestore, planification notifications, notice de succès et réinitialisation du formulaire. |
| **CT-04** | Validation formulaire médicament | `endDate < startDate` ou heure `25:99` ou champ vide. | Affichage des erreurs sous les champs concernés, aucune insertion en base. |
| **CT-05** | Prise d'une dose du jour | Appui sur une dose `Pending` ou `Missed` dans `Today`. | Statut passe à `Taken` (`#3DA35D`), notification annulée, compteur `X of Y` incrémenté, animation `SuccessOverlay` jouée. |
| **CT-06** | Expiration automatique > 2h | Une dose `Pending` prévue à `T0` est consultée à `T0 + 2h01`. | `expireMissedDoses` bascule automatiquement le statut à `Missed` (`#E4572E`). |
| **CT-07** | Recherche openFDA nominale | Saisie `"Advil"`, attente > 450 ms. | Requête envoyée après debounce, jusqu'à 5 cartes affichées avec troncature à 420 car. et mention légale. |
| **CT-08** | Recherche openFDA inexistante / hors ligne | Saisie `"zzzzzz"` (404) ou réseau coupé. | `404` affiche `"No label found..."` ; erreur réseau affiche carte rouge + bouton `"Try again"`. |
| **CT-09** | Calcul d'observance hebdomadaire | Chargement de données de test (`Load sample data` en dev). | L'onglet `History` affiche les semaines triées de la plus récente à la plus ancienne avec pourcentages exacts et max 30 doses récentes. |
| **CT-10** | Suppression de médicament | Clic `Delete` + confirmation sur un médicament existant. | Annulation des notifications liées, suppression SQLite (+ cascade sur `doses`) et suppression Firestore. |
| **CT-11** | Déconnexion complète | Clic `Log out` + confirmation dans `Settings`. | Annulation de toutes les notifications, purge SQLite locale, retour à `/login`. |

---

## 12. Limites Actuelles Constatées et Évolutions Envisageables

L'analyse du code source V1 met en évidence plusieurs points de vigilance techniques et pistes d'évolution prioritaires pour une V1.1 / V2 :

1. **Synchronisation des doses et modification des traitements :**
   - *Constat V1 :* Seule la définition des médicaments (`medications`) est synchronisée avec Firestore ; l'état des prises (`taken`, `missed`, `takenAt`) reste exclusivement local (perdu lors d'une déconnexion ou d'un changement d'appareil). De plus, `pullMedications` ignore les médicaments déjà présents localement et l'UI ne propose pas d'écran d'édition.
   - *Évolution recommandée :* Ajouter une sous-collection ou collection `doses` dans Firestore avec stratégie de réconciliation horodatée (`updatedAt`) et un écran d'édition de traitement.
2. **Renouvellement de la fenêtre de 60 notifications :**
   - *Constat V1 :* La fenêtre de 60 notifications est rafraîchie au démarrage de l'application (`AuthGate`), à l'ajout d'un médicament et à l'activation dans `Settings`. Pour un traitement long avec plusieurs prises par jour (ex. 4 prises/jour = 15 jours d'autonomie), si l'utilisateur ne rouvre pas l'application durant plus de 15 jours, les rappels suivants ne seront pas planifiés.
   - *Évolution recommandée :* Replanifier glissièrement la file de 60 notifications à chaque validation de prise (`completeDose`) et/ou via une tâche de fond périodique (`expo-background-task`).
3. **Exploitation de la colonne `doses.note` :**
   - *Constat V1 :* La migration SQLite v2 a ajouté la colonne `note` sur la table `doses`, mais aucune interface ne permet actuellement de saisir ou d'afficher une note liée à une prise spécifique (ex. motif d'un oubli ou effet ressenti).
   - *Évolution recommandée :* Ajouter un modal ou tiroir de détail sur `DoseItem` permettant de consigner une observation sur une dose.
4. **Ergonomie de saisie des dates et heures :**
   - *Constat V1 :* Les heures (`HH:MM`) et dates (`YYYY-MM-DD`) sont saisies au clavier sous forme de texte brut.
   - *Évolution recommandée :* Intégrer des sélecteurs natifs (`DateTimePicker`) tout en conservant le format pivot `YYYY-MM-DD` / `HH:MM`.
5. **Recherche médicamenteuse et internationalisation :**
   - *Constat V1 :* L'application est entièrement rédigée en anglais et la recherche openFDA interroge uniquement `openfda.brand_name` (marché américain).
   - *Évolution recommandée :* Ajouter l'internationalisation (FR/EN/AR) et étendre la recherche au champ `openfda.generic_name` ou à une base de données locale/nationale selon le pays de déploiement.
6. **Couverture de tests automatisés :**
   - *Constat V1 :* Seul le contrôle statique `npm run typecheck` est présent dans `package.json`.
   - *Évolution recommandée :* Ajouter des tests unitaires (`jest` / `vitest` sur `doseSlots.ts`, `dates.ts`, validation et calcul d'observance) et des tests E2E (`Maestro` ou `Detox`).
