En souvenir - SAÉ 302 - Document technique

1 -  Présentation

En souvenir, est ma première application web installable (PWA) qui consiste à prendre une photo avec la caméra du téléphone et de placé la 
photo sur une carte en fonction de la position de l'utilisateur, la photo est enregistrée sous forme de souvenir sur la carte dont l'utilisateur
eut revoir plus tard autant qu'il le veut

Les liens :
- Site : https://wd-eros.github.io/En-Souvenir/
- Dépôt : https://github.com/WD-Eros/En-Souvenir/

2 - Fonctionnalités

- Afficher une carte et la localisation (bouton de position).
- Prendre une photo avec la caméra, la visualiser, puis la placer sur la carte.
- Lister les photos (souvenirs) et les retrouvers au rechargement de la page.
- Afficher la météo à la position de l'utilisateur.
- Installer l'application sur le téléphone et l'ouvrir hors connexion (EN COURS).

<--  A partir d'ici -->

3 - Arborescence

| Élément | Rôle |
| index.html | Page unique : écran carte, écran « Ajouter », fenêtre d'installation |
| css/style.css | Styles personnalisés (reset, couleurs, taille de la carte) |
| js/app.js | Fonctionnalités : carte, position, caméra, photos, météo, stockage |
| js/pwa.js | Installation de la PWA et enregistrement du service worker |
| service_worker.js | Cache des fichiers pour le mode hors-ligne |
| favicon/ | Icônes et "site.webmanifest" |
| lib/bootstrap/ | Librairie graphique Bootstrap |
| lib/leaflet/dist/ | Librairie de cartes Leaflet |

4 - Librairies

- Bootstrap 5.3.9 (librairie graphique) : grille responsive (carte à gauche et colonne
  à droite sur grand écran, empilées sur téléphone), boutons, cartes, fenêtre modale.
- Leaflet 1.9.4 (librairie externe) : affichage de la carte OpenStreetMap et des marqueurs.
- Je me suis tourné autour de mon idée de base pour réalisé ce projet, je voulais 

5 - API Web utilisées

Géolocalisation (`navigator.geolocation`)
- Fonction : `getCurrentPosition(succès, erreur, options)`.
- Où : `askPosition` (bouton de position) et `placePhoto` (position de la photo).
- Options : précision normale, position gardée 60 s, délai maximum 10 s.
- Résultat : latitude et longitude utilisées pour centrer la carte et poser un marqueur.
- Gestion d'erreur : message affiché si la position est refusée ou indisponible.

### Caméra (`navigator.mediaDevices.getUserMedia`)
- Fonction : demande l'accès à la caméra arrière, le flux est affiché dans une balise `<video>`.
- Prise de photo : l'image de la vidéo est dessinée dans un `<canvas>`, réduite à 800 px
  de large, puis convertie en texte avec `toDataURL("image/jpeg", 0.7)`.
- Contrainte : nécessite un contexte sécurisé (HTTPS ou localhost), sinon
  `navigator.mediaDevices` n'existe pas. [Explique pourquoi le test en HTTP a échoué.]
 
## 6. API externe : Open-Meteo

- Adresse appelée : `https://api.open-meteo.com/v1/forecast` avec la latitude, la longitude
  et le paramètre `current` (température, code météo, vent).
- Appel avec `fetch`, réponse au format JSON, lue dans `data.current`.
- Le code météo (norme WMO) est converti en texte français par la fonction `weatherText`.
- Gratuit pour un usage non commercial, sans clé d'API.
- Cas d'erreur : si le réseau échoue, la carte affiche « Indisponible ».

## 7. Persistance : localStorage

- Clé : `mes_lieux_photos`.
- Contenu : un tableau d'objets `{ image, lat, lon }` converti avec `JSON.stringify`
  et relu avec `JSON.parse`.
- Chargement au démarrage (`loadPhotos`) : si les données sont absentes ou invalides,
  on repart d'un tableau vide.
- Enregistrement (`savePhotos`) : renvoie `false` si le stockage est plein (limite d'environ 5 Mo),
  la photo n'est alors pas ajoutée et un message s'affiche.
- Les données sont propres à un site et à un navigateur (donc `localhost` et l'adresse GitHub Pages
  ne partagent pas leurs souvenirs).
- [Différence avec `sessionStorage` : effacé à la fermeture de l'onglet. À reformuler.]

## 8. Fonctionnement de la PWA

- **Manifeste** (`favicon/site.webmanifest`) : nom, couleurs, icônes 192 et 512 px,
  mode `standalone`.
- **Installation** : l'événement `beforeinstallprompt` est intercepté, une fenêtre Bootstrap
  propose d'installer, puis `prompt()` lance l'installation.
- **Service worker** (`service_worker.js`) :
  - `install` : met en cache la liste `RESSOURCES` (si un fichier manque, tout échoue).
  - `activate` : supprime les anciens caches.
  - `fetch` : stratégie « cache d'abord », sinon réseau.
  - `VERSION` doit être changée à chaque modification du code, sinon l'ancienne version reste servie.
- **Hors-ligne** : l'application s'ouvre et affiche les souvenirs, mais les tuiles de la carte
  et la météo ont besoin du réseau.

## 9. Interactions (événements)

[Liste les événements utilisés : clic sur les onglets, sur le bouton de position, sur
« Prendre la photo », « Placer sur la carte », « Annuler », `beforeinstallprompt`, `appinstalled`.]

## 10. Limites connues et améliorations possibles

- Le fond de carte et la météo ne sont pas disponibles hors-ligne.
- La position de la photo est demandée au clic sur « Placer sur la carte », pas au moment de la prise.
- Les souvenirs n'ont ni titre ni date.
- [Ajoute ce que tu as constaté en testant sur ton téléphone.]

## 11. Tester le projet

1. En local : `python3 -m http.server 8000`, puis ouvrir `http://localhost:8000`.
2. En ligne : ouvrir le lien GitHub Pages sur un téléphone (HTTPS requis pour la caméra).
3. Mode hors-ligne : installer l'appli, couper le réseau, la rouvrir.

## 12. Crédits

- Bootstrap, Leaflet, OpenStreetMap (données de la carte), Open-Meteo (météo).
- [Précise ici comment tu as utilisé une IA pour t'aider, si ton enseignant le demande.]
