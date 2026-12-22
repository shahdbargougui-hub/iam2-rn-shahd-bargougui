# Modèle de données

## SQLite (version 1)
Table books : id, title, author, status (todo | reading | done), created_at.

## Firestore
Collection books : title, author, status, ownerId, createdAt (serverTimestamp).

## Règles de sécurité (brouillon)
Règles de sécurité (brouillon) :
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /books/{bookId} {
      allow read: if request.auth != null && resource.data.ownerId == request.auth.uid;
      allow create: if request.auth != null && request.resource.data.ownerId == request.auth.uid;
      allow update: if request.auth != null && resource.data.ownerId == request.auth.uid && request.resource.data.ownerId == resource.data.ownerId;
      allow delete: if request.auth != null && resource.data.ownerId == request.auth.uid;
    }
  }
}
```
Le brouillon de règles est écrit maintenant ; vous le publierez et le testerez plus tard, avec la méthode de la séance 04.
