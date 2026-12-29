/******************************************************************************/
/* Constantes                                                                 */
/******************************************************************************/

// Nom du cache. À CHANGER (ex : "0.2") à chaque modification d'un fichier,
// sinon le navigateur continue d'afficher l'ancienne version.
const VERSION = "0.4";

// Fichiers gardés en mémoire pour fonctionner hors-ligne.
// Si UN SEUL fichier de la liste n'existe pas, rien n'est mis en cache.
const RESSOURCES = [
	"./",
	"./index.html",

	"./css/style.css",

	"./js/pwa.js",
	"./js/app.js",

	"./favicon/apple-touch-icon.png",
	"./favicon/favicon.ico",
	"./favicon/favicon.svg",
	"./favicon/favicon-96x96.png",
	"./favicon/site.webmanifest",
	"./favicon/web-app-manifest-192x192.png",
	"./favicon/web-app-manifest-512x512.png",

	"./lib/bootstrap/css/bootstrap.min.css",
	"./lib/bootstrap/js/bootstrap.bundle.min.js",

	"./lib/leaflet/dist/leaflet.css",
	"./lib/leaflet/dist/leaflet.js",
	"./lib/leaflet/dist/images/marker-icon.png",
	"./lib/leaflet/dist/images/marker-icon-2x.png",
	"./lib/leaflet/dist/images/marker-shadow.png"
];

/******************************************************************************/
/* Écouteurs                                                                  */
/******************************************************************************/

self.addEventListener("install", onInstall);
self.addEventListener("activate", onActivate);
self.addEventListener("fetch", onFetch);

/******************************************************************************/
/* Installation : on copie les fichiers dans le cache                         */
/******************************************************************************/

function onInstall(event)
{
	// waitUntil : on attend la fin de la copie avant de terminer l'installation
	event.waitUntil(caching());
	// On active tout de suite ce service worker, sans attendre
	self.skipWaiting();
}

async function caching()
{
	const CACHE = await caches.open(VERSION);
	await CACHE.addAll(RESSOURCES);
}

/******************************************************************************/
/* Activation : on supprime les anciens caches                                */
/******************************************************************************/

function onActivate(event)
{
	event.waitUntil(deleteOldCaches());
}

async function deleteOldCaches()
{
	const KEYS = await caches.keys();

	for(const KEY of KEYS)
	{
		if(KEY !== VERSION)
		{
			await caches.delete(KEY);
		}
	}
}

/******************************************************************************/
/* Fetch : à chaque demande de fichier                                        */
/******************************************************************************/

function onFetch(event)
{
	// On répond avec le fichier du cache, sinon avec celui du réseau
	event.respondWith(getResponse(event.request));
}

async function getResponse(request)
{
	const RESPONSE = await caches.match(request);

	if(RESPONSE)
	{
		return RESPONSE;
	}

	return fetch(request);
}
