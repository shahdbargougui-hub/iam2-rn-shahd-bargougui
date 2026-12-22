# Modèle de données

## SQLite (version 2)
Table books : id, title, author, status (todo | reading | done), created_at.

La version 2 ajoute les colonnes de synchronisation : remote_id (identifiant du document Firestore), owner_id, dirty (modification à envoyer), deleted (suppression à envoyer), revision.

## Firestore
Collection books : title, author, status, ownerId, createdAt (date de l'ajout sur l'appareil, même hors ligne), updatedAt (serverTimestamp).

## Règles de sécurité
Les règles sont dans `firestore.rules`. Seul le propriétaire (`ownerId`) lit, modifie ou supprime ses livres.
