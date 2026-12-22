# s6-iot-dashboard

Séance 06 - IoT Dashboard (IAM2, React Native avec Expo)

## Auteur

Shahd Bargougui

## Ce qui est réalisé

- Appareil simulé dans Wokwi : ESP32, capteur DHT22 et LED (fichiers dans device/)
- Connexion MQTT sur WebSocket sécurisé (wss) avec MQTT.js et un hook useMqtt
- Topics iset/iam2/identifiant/sensors, status, cmd/led et state/led
- Badge En ligne / Hors ligne tiré du message retenu et du testament (LWT)
- Commande de la LED avec accusé de réception et délai de 5 secondes
- Historique des mesures dans SQLite (500 au plus), statistiques et mini graphique
- Défi (alerte de seuil avec notification locale) : fait

## Lancer le projet

1. npm install
2. Ouvrir https://wokwi.com/projects/481765321571531777, remplacer prenom-nom par l'identifiant de device/sketch.ino, puis lancer la simulation
3. npx expo start, puis scanner le QR code avec Expo Go

## Captures d'écran

![Tableau de bord avec l'appareil en ligne](screenshots/s6-dashboard.png)
![Historique et mini graphique](screenshots/s6-history.png)

## Environnement

- Expo SDK : 58
- MQTT.js : version de mqtt indiquée dans package.json
- Broker : broker.hivemq.com (public)
- Identifiant de l'appareil : valeur de STUDENT_ID
- Téléphone : modèle et version du système
- Expo Go : version affichée dans l'application

## Limites connues

- Le broker public est ouvert à tous : aucune donnée personnelle ne doit y passer.
- Les mesures publiées pendant que l'application est fermée ne sont pas enregistrées.

## Sortie de npx expo-doctor@latest

Collez ici la sortie complète de la commande, dans un bloc de code.
