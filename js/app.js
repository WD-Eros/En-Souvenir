/******************************************************************************/
/* Éléments de la page                                                        */
/******************************************************************************/
// On récupère les éléments HTML grâce à leur id, pour pouvoir les utiliser.

const SCREEN_MAP = document.getElementById("screen_map");
const SCREEN_NEW = document.getElementById("screen_new");
const TAB_MAP = document.getElementById("tab_map");
const TAB_NEW = document.getElementById("tab_new");

const POSITION_BUTTON = document.getElementById("position_button");
const POSITION_STATUS = document.getElementById("position_status");

const CAMERA_STATUS = document.getElementById("camera_status");
const CAMERA_VIDEO = document.getElementById("camera_video");
const PHOTO_BUTTON = document.getElementById("photo_button");
const CANCEL_BUTTON = document.getElementById("cancel_button");
const PLACE_BUTTON = document.getElementById("place_button");
const PHOTO_CANVAS = document.getElementById("photo_canvas");

const PHOTO_MENU = document.getElementById("photo_menu");
const WEATHER = document.getElementById("weather");

/******************************************************************************/
/* Variables globales                                                         */
/******************************************************************************/

// Le marqueur de l'utilisateur (vide tant que la position n'est pas connue)
let userMarker;
// Le flux de la caméra (vide tant que la caméra n'est pas ouverte)
let cameraStream;
// La dernière photo prise, sous forme de texte (en attendant de la placer)
let lastImage;

// Nom sous lequel les photos sont rangées dans le localStorage du navigateur
const STORAGE_KEY = "mes_lieux_photos";

// Largeur maximale d'une photo enregistrée (le localStorage est limité à ~5 Mo)
const MAX_WIDTH = 800;

// Toutes les photos prises : { image, lat, lon }.
// Au démarrage, on récupère celles déjà enregistrées dans le localStorage.
const PHOTOS = loadPhotos();

// Adresse de l'API météo Open-Meteo (gratuite, sans clé)
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast";

// Options de la géolocalisation, communes à la position et aux photos
const POSITION_OPTIONS = {
	enableHighAccuracy: false, // position approximative, mais rapide
	maximumAge: 60000,         // accepte une position vieille de moins d'1 minute
	timeout: 10000             // abandonne après 10 secondes
};

/******************************************************************************/
/* Écouteurs                                                                  */
/******************************************************************************/
// Quand on clique sur un bouton, le navigateur appelle la fonction indiquée.

TAB_MAP.addEventListener("click", showMap);
TAB_NEW.addEventListener("click", showNew);
POSITION_BUTTON.addEventListener("click", askPosition);
PHOTO_BUTTON.addEventListener("click", takePhoto);
PLACE_BUTTON.addEventListener("click", placePhoto);
CANCEL_BUTTON.addEventListener("click", showMap);

/******************************************************************************/
/* Choix de l'écran                                                           */
/******************************************************************************/

// On montre la carte, on cache l'écran caméra et on coupe la caméra
function showMap()
{
	SCREEN_MAP.hidden = false;
	SCREEN_NEW.hidden = true;
	stopCamera();

	// Leaflet recalcule la taille de la carte, au cas où elle aurait changé
	MAP.invalidateSize();
}

// On fait l'inverse et on ouvre la caméra
function showNew()
{
	SCREEN_MAP.hidden = true;
	SCREEN_NEW.hidden = false;
	PHOTO_CANVAS.hidden = true; // on efface la photo précédente
	PLACE_BUTTON.hidden = true;
	PLACE_BUTTON.disabled = false;
	lastImage = null;
	startCamera();
}

/******************************************************************************/
/* Carte (librairie Leaflet)                                                  */
/******************************************************************************/

// On crée la carte dans <div id="map"> et on la centre sur la France (zoom 6)
const MAP = L.map("map").setView([46.6, 2.4], 6);

// On ajoute le fond de carte : les images viennent du site OpenStreetMap
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
	maxZoom: 19,
	attribution: "&copy; OpenStreetMap"
}).addTo(MAP);

/******************************************************************************/
/* Position (API Geolocation)                                                 */
/******************************************************************************/

function askPosition()
{
	POSITION_STATUS.textContent = "Recherche de la position…";

	// Le navigateur demande l'autorisation à l'utilisateur, puis appelle
	// onPosition si ça marche, ou onPositionError si ça échoue.
	// Le 3e paramètre contient des options pour aller plus vite.
	navigator.geolocation.getCurrentPosition(onPosition, onPositionError, POSITION_OPTIONS);
}

// Appelée avec la position trouvée
function onPosition(position)
{
	const LATITUDE = position.coords.latitude;
	const LONGITUDE = position.coords.longitude;

	POSITION_STATUS.textContent = "Latitude : " + LATITUDE + " / Longitude : " + LONGITUDE;

	// On centre la carte sur la position (zoom 16 = niveau de la rue)
	MAP.setView([LATITUDE, LONGITUDE], 16);

	// S'il y a déjà un marqueur d'un clic précédent, on l'enlève
	if(userMarker)
	{
		userMarker.remove();
	}

	// On pose un marqueur à la position, avec une bulle de texte
	userMarker = L.marker([LATITUDE, LONGITUDE]).addTo(MAP);
	userMarker.bindPopup("Vous êtes ici").openPopup();

	// On affiche la météo de cet endroit
	showWeather(LATITUDE, LONGITUDE);
}

// Appelée si la position est refusée ou introuvable
function onPositionError(error)
{
	POSITION_STATUS.textContent = "Erreur : " + error.message;
}

/******************************************************************************/
/* Caméra (API MediaDevices)                                                  */
/******************************************************************************/

// "async" nous permet d'utiliser "await" : on attend la réponse de l'utilisateur
async function startCamera()
{
	// navigator.mediaDevices n'existe que sur une page sécurisée (HTTPS ou localhost)
	if( ! navigator.mediaDevices)
	{
		CAMERA_STATUS.textContent = "Caméra indisponible : la page doit être en HTTPS (ou localhost).";
		return;
	}

	CAMERA_STATUS.textContent = "Demande d'accès à la caméra…";

	try
	{
		// On demande la caméra arrière (si elle existe) ; sans le son
		cameraStream = await navigator.mediaDevices.getUserMedia({
			video: { facingMode: "environment" },
			audio: false
		});

		// On branche le flux de la caméra sur l'élément <video> et on l'affiche
		CAMERA_VIDEO.srcObject = cameraStream;
		CAMERA_VIDEO.hidden = false;
		CAMERA_STATUS.textContent = "Cadrez, puis prenez la photo (ou annulez).";
	}
	catch(error)
	{
		// Si l'utilisateur refuse ou s'il n'y a pas de caméra, on arrive ici
		CAMERA_STATUS.textContent = "Erreur : " + error.message;
	}
}

// On coupe la caméra (le voyant de l'appareil s'éteint)
function stopCamera()
{
	if(cameraStream)
	{
		// Un flux contient des "pistes" (ici une seule : la vidéo)
		for(const TRACK of cameraStream.getTracks())
		{
			TRACK.stop();
		}
		cameraStream = null;
	}
	CAMERA_VIDEO.hidden = true;
}

// On "photographie" l'image actuelle de la vidéo
function takePhoto()
{
	// Pas de caméra ouverte : rien à photographier
	if( ! cameraStream)
	{
		return;
	}

	// Le canvas prend la taille de la vidéo, puis on y dessine l'image de la vidéo
	// On réduit la photo (MAX_WIDTH au maximum) pour économiser la place du stockage
	const RATIO = Math.min(1, MAX_WIDTH / CAMERA_VIDEO.videoWidth);
	PHOTO_CANVAS.width = CAMERA_VIDEO.videoWidth * RATIO;
	PHOTO_CANVAS.height = CAMERA_VIDEO.videoHeight * RATIO;
	PHOTO_CANVAS.getContext("2d").drawImage(CAMERA_VIDEO, 0, 0, PHOTO_CANVAS.width, PHOTO_CANVAS.height);

	PHOTO_CANVAS.hidden = false;

	// On transforme l'image en texte (JPEG, qualité 70 %) pour pouvoir la garder
	lastImage = PHOTO_CANVAS.toDataURL("image/jpeg", 0.7);

	// La photo est affichée tout de suite ; le bouton permet de la placer ensuite
	PLACE_BUTTON.hidden = false;
	CAMERA_STATUS.textContent = "Photo prise. Placez-la sur la carte, ou reprenez-en une.";
}

// L'utilisateur clique sur "Placer sur la carte" : on cherche sa position
function placePhoto()
{
	// On désactive le bouton pour éviter un double clic pendant la recherche
	PLACE_BUTTON.disabled = true;
	CAMERA_STATUS.textContent = "Recherche de la position…";
	navigator.geolocation.getCurrentPosition(onPhotoPosition, onPhotoPositionError, POSITION_OPTIONS);
}

// Appelée avec la position de la photo
function onPhotoPosition(position)
{
	const LATITUDE = position.coords.latitude;
	const LONGITUDE = position.coords.longitude;

	// On garde la photo et son lieu dans la liste
	const PHOTO = { image: lastImage, lat: LATITUDE, lon: LONGITUDE };
	PHOTOS.push(PHOTO);

	// On l'enregistre dans le localStorage. Si c'est plein, on annule.
	if( ! savePhotos())
	{
		PHOTOS.pop();
		PLACE_BUTTON.disabled = false;
		CAMERA_STATUS.textContent = "Stockage plein : la photo n'a pas été enregistrée.";
		return;
	}

	// On met à jour la liste des souvenirs
	showList();

	// On revient à la carte, centrée sur la photo
	showMap();
	MAP.setView([LATITUDE, LONGITUDE], 16);

	// Le marqueur de la photo, avec sa bulle ouverte
	addPhotoMarker(PHOTO).openPopup();
}

// Pose sur la carte le marqueur d'une photo, dont la bulle contient l'image
function addPhotoMarker(photo)
{
	const MARKER = L.marker([photo.lat, photo.lon]).addTo(MAP);
	MARKER.bindPopup('<img src="' + photo.image + '" width="200">');
	return MARKER;
}

// Appelée si la position de la photo est introuvable
function onPhotoPositionError(error)
{
	// On réactive le bouton pour pouvoir réessayer
	PLACE_BUTTON.disabled = false;
	CAMERA_STATUS.textContent = "Photo non placée, erreur de position : " + error.message;
}

/******************************************************************************/
/* Liste des souvenirs                                                        */
/******************************************************************************/

// On reconstruit la liste à partir du tableau PHOTOS
function showList()
{
	let html = "";

	// Pour chaque photo (i vaut 0, 1, 2…) on ajoute un <li> au texte HTML
	for(let i = 0; i < PHOTOS.length; i++)
	{
		const PHOTO = PHOTOS[i];

		// Une "carte" Bootstrap : image en haut (card-img-top), texte dessous (card-body)
		html += '<li class="card mb-2">';
		html += '<img class="card-img-top" src="' + PHOTO.image + '">';
		html += '<div class="card-body">';
		html += '<h3 class="h6 card-title">Souvenir ' + (i + 1) + "</h3>";
		// toFixed(5) garde 5 chiffres après la virgule
		html += '<p class="card-text mb-0">Latitude : ' + PHOTO.lat.toFixed(5) + "</p>";
		html += '<p class="card-text mb-0">Longitude : ' + PHOTO.lon.toFixed(5) + "</p>";
		html += "</div>";
		html += "</li>";
	}

	// On remplace d'un coup le contenu de <ul id="photo_menu">
	PHOTO_MENU.innerHTML = html;
}

/******************************************************************************/
/* Météo (API externe Open-Meteo)                                             */
/******************************************************************************/
// Open-Meteo n'est pas une librairie à installer : c'est une API. On envoie une
// demande par internet (fetch) et on reçoit la réponse au format JSON.

async function showWeather(latitude, longitude)
{
	WEATHER.innerHTML = '<h2 class="h5">Météo</h2><p class="mb-0">Chargement…</p>';

	try
	{
		// L'adresse contient la position et les données demandées
		const URL = WEATHER_URL + "?latitude=" + latitude + "&longitude=" + longitude
			+ "&current=temperature_2m,weather_code,wind_speed_10m";

		const RESPONSE = await fetch(URL);

		// Si le serveur répond par une erreur, on passe dans le catch
		if( ! RESPONSE.ok)
		{
			throw new Error("réponse " + RESPONSE.status);
		}

		// On transforme la réponse (du texte JSON) en objet JavaScript
		const DATA = await RESPONSE.json();
		const CURRENT = DATA.current;

		WEATHER.innerHTML = '<h2 class="h5">Météo</h2>'
			+ '<p class="mb-1">' + weatherText(CURRENT.weather_code) + "</p>"
			+ '<p class="mb-1">Température : ' + CURRENT.temperature_2m + " °C</p>"
			+ '<p class="mb-0">Vent : ' + CURRENT.wind_speed_10m + " km/h</p>";
	}
	catch(error)
	{
		// Pas de réseau, serveur en panne…
		WEATHER.innerHTML = '<h2 class="h5">Météo</h2><p class="mb-0">Indisponible : ' + error.message + "</p>";
	}
}

// Open-Meteo donne un numéro ("weather_code") : on le transforme en texte
function weatherText(code)
{
	if(code === 0) return "Ciel dégagé";
	if(code <= 3) return "Nuageux";
	if(code === 45 || code === 48) return "Brouillard";
	if(code >= 51 && code <= 57) return "Bruine";
	if(code >= 61 && code <= 67) return "Pluie";
	if(code >= 71 && code <= 77) return "Neige";
	if(code >= 80 && code <= 82) return "Averses";
	if(code === 85 || code === 86) return "Averses de neige";
	if(code >= 95) return "Orage";
	return "Météo inconnue";
}

/******************************************************************************/
/* Persistance (localStorage)                                                 */
/******************************************************************************/
// Le localStorage garde des couples "clé → texte" dans le navigateur, même
// après la fermeture de la page. Comme il ne sait stocker que du texte, on
// transforme le tableau en JSON (texte) pour écrire, et on fait l'inverse pour lire.

// Lit les photos enregistrées (ou un tableau vide s'il n'y en a pas)
function loadPhotos()
{
	try
	{
		const TEXT = localStorage.getItem(STORAGE_KEY);

		// Rien d'enregistré pour l'instant
		if(TEXT === null)
		{
			return [];
		}

		// JSON.parse : du texte JSON vers un tableau JavaScript
		return JSON.parse(TEXT);
	}
	catch(error)
	{
		// Données illisibles : on repart de zéro
		console.error("Lecture du localStorage impossible :", error);
		return [];
	}
}

// Enregistre le tableau PHOTOS. Retourne false si le stockage est plein.
function savePhotos()
{
	try
	{
		// JSON.stringify : du tableau JavaScript vers du texte JSON
		localStorage.setItem(STORAGE_KEY, JSON.stringify(PHOTOS));
		return true;
	}
	catch(error)
	{
		console.error("Écriture du localStorage impossible :", error);
		return false;
	}
}

/******************************************************************************/
/* Démarrage                                                                  */
/******************************************************************************/
// À la fin du fichier : la carte existe déjà, on peut y remettre les photos.

for(const PHOTO of PHOTOS)
{
	addPhotoMarker(PHOTO);
}

if(PHOTOS.length > 0)
{
	showList();

	// On centre la carte sur la dernière photo prise
	const LAST = PHOTOS[PHOTOS.length - 1];
	MAP.setView([LAST.lat, LAST.lon], 14);
}
