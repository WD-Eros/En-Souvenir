/******************************************************************************/
/* Éléments de la page                                                        */
/******************************************************************************/

// La fenêtre d'installation (composant "modal" de Bootstrap) et son bouton.
// Le bouton "Plus tard" n'a pas besoin de code : data-bs-dismiss="modal" suffit.
const INSTALL_MODAL = document.getElementById("install_modal");
const INSTALL_BUTTON = document.getElementById("install_button");

/******************************************************************************/
/* Variable globale                                                           */
/******************************************************************************/

// Le navigateur nous prévient qu'on peut installer l'appli : on garde cet
// évènement pour pouvoir lancer l'installation plus tard, au clic.
let beforeInstallPromptEvent;

/******************************************************************************/
/* Écouteurs                                                                  */
/******************************************************************************/

INSTALL_BUTTON.addEventListener("click", installPwa);

// Évènements envoyés par le navigateur
window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
window.addEventListener("appinstalled", onAppInstalled);

/******************************************************************************/
/* Main                                                                       */
/******************************************************************************/

registerServiceWorker();

/******************************************************************************/
/* Installer la PWA                                                           */
/******************************************************************************/

// Le navigateur dit : "l'appli peut être installée"
function onBeforeInstallPrompt(event)
{
	// On empêche l'affichage automatique de la fenêtre du navigateur
	event.preventDefault();

	// On garde l'évènement et on affiche NOTRE fenêtre Bootstrap
	beforeInstallPromptEvent = event;
	bootstrap.Modal.getOrCreateInstance(INSTALL_MODAL).show();
}

// L'utilisateur a cliqué sur "Installer"
async function installPwa()
{
	// On affiche la fenêtre d'installation du navigateur
	const RESULT = await beforeInstallPromptEvent.prompt();

	switch(RESULT.outcome)
	{
		case "accepted": console.log("Installation acceptée"); break;
		case "dismissed": console.log("Installation refusée"); break;
	}
}

// L'application vient d'être installée
function onAppInstalled()
{
	console.log("PWA installée");
}

/******************************************************************************/
/* Service Worker (le hors-ligne)                                             */
/******************************************************************************/

async function registerServiceWorker()
{
	// Tous les navigateurs ne gèrent pas les service workers
	if( ! ("serviceWorker" in navigator))
	{
		console.warn("Service Worker non supporté");
		return;
	}

	try
	{
		const REGISTRATION = await navigator.serviceWorker.register("./service_worker.js");
		console.log("Service Worker enregistré, portée :", REGISTRATION.scope);
	}
	catch(error)
	{
		// Arrive en HTTP sur une adresse IP : il faut du HTTPS ou localhost
		console.error("Service Worker non enregistré :", error);
	}
}
