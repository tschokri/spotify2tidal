// src/services/authRedirectHandler.ts

import { init as initTidal, finalizeLogin as finalizeTidalLogin } from "@tidal-music/auth";
import { SpotifyApi, AuthorizationCodeWithPKCEStrategy } from "@spotify/web-api-ts-sdk";

// Assumes environment variables are available
const TIDAL_CLIENT_ID = import.meta.env.VITE_TIDAL_CLIENT_ID!;
const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID!;
const REDIRECT_URI = import.meta.env.VITE_REDIRECT_TARGET!; // This should be the same for both

export const handleAuthRedirect = async () => {
	const url = new URL(window.location.href);
	const code = url.searchParams.get("code");
	const state = url.searchParams.get("state"); // Spotify uses state to prevent CSRF

	if (!code) {
		return; // No auth code in the URL, nothing to do here.
	}

	// Heuristic: Check if the state parameter is present, which is used by Spotify's PKCE flow.
	// A more robust method would be to store which service you are expecting a redirect from.
	// For now, let's assume Spotify uses 'state' and TIDAL doesn't, or you can use localStorage.

	// A better approach: store the expected service in localStorage before redirecting
	const expectedService = localStorage.getItem("auth_in_progress");

	if (expectedService === "spotify" && state) {
		console.log("Processing Spotify redirect...");
		// Use the Spotify SDK's internal authentication
		const spotifyAuth = new AuthorizationCodeWithPKCEStrategy(SPOTIFY_CLIENT_ID, REDIRECT_URI, []);
		const spotifyApi = new SpotifyApi(spotifyAuth);
		try {
			await spotifyApi.authenticate();
			console.log("Spotify authentication successful.");
		} catch (err) {
			console.error("Spotify authentication failed:", err);
		}
		localStorage.removeItem("auth_in_progress");
		// Clean the URL
		window.history.replaceState({}, document.title, window.location.pathname);
	} else if (expectedService === "tidal") {
		console.log("Processing TIDAL redirect...");
		try {
			await initTidal({
				clientId: TIDAL_CLIENT_ID,
				credentialsStorageKey: "tidalAuthorizationCode",
			});
			await finalizeTidalLogin(window.location.search);
			console.log("TIDAL authentication successful.");
		} catch (err) {
			console.error("TIDAL authentication failed:", err);
		}
		localStorage.removeItem("auth_in_progress");
		// Clean the URL
		window.history.replaceState({}, document.title, window.location.pathname);
	}
};
