# Projet - Bibliothèque personnelle

## Idée en une phrase
Une application mobile pour suivre les livres lus, en cours de lecture et à lire, avec synchronisation entre appareils.

## Utilisateur cible et problème
Les lecteurs assidus qui veulent garder une trace de leurs lectures et recevoir des rappels pour reprendre un livre en cours.

## Écrans (3 à 6)
| Écran | Rôle | Source de données |
|---|---|---|
| Accueil / Liste | Affiche tous les livres par statut | SQLite |
| Détail livre | Consulte et modifie un livre | SQLite + Firestore |
| Recherche | Recherche des livres via API Open Library | REST |
| Connexion | Authentification Firebase | Firebase |

## Exigences obligatoires
| Exigence | Réalisation prévue |
|---|---|
| Authentification Firebase | Écran de connexion avec email/mot de passe Firebase Auth |
| Collection Firestore et règles | Collection `books` : title, author, status, ownerId, createdAt ; lecture/écriture réservées au propriétaire |
| API REST avec TanStack Query | Open Library API (`openlibrary.org/search.json`), endpoint de recherche par titre |
| Table SQLite et migration | Table `books` : id, title, author, status, created_at ; version 2 : colonnes de synchronisation ; évolution prévue : colonne `notes` en version 3 |
| Redémarrage hors ligne d'un écran | Écran Accueil : la liste SQLite reste disponible sans réseau |
| Notification locale planifiée | Rappel quotidien si un livre est en statut "reading" depuis plus de 3 jours |
| Bonus MQTT (facultatif) | non |

## Validation
Statut : à valider
