import { useEffect, useState, useRef } from "react";
import { AuthorizationCodeWithPKCEStrategy, SpotifyApi, type SdkOptions } from "@spotify/web-api-ts-sdk";

export const useSpotify = (clientId: string, redirectUri: string, scopes: string[], config?: SdkOptions) => {
	const [sdk, setSdk] = useState<SpotifyApi | null>(null);
	const [isAuthenticated, setIsAuthenticated] = useState(false);

	// Use refs to prevent re-creation of SDK instances
	const sdkRef = useRef<SpotifyApi | null>(null);
	const authRef = useRef<AuthorizationCodeWithPKCEStrategy | null>(null);
	const initializedRef = useRef(false);

	useEffect(() => {
		// Only initialize once per component lifecycle
		if (initializedRef.current) return;
		initializedRef.current = true;

		console.log("🎵 Initializing Spotify SDK...");

		// Initialize the SDK and check for an existing token.
		const auth = new AuthorizationCodeWithPKCEStrategy(clientId, redirectUri, scopes);
		const instance = new SpotifyApi(auth, config);

		// Store in refs to prevent re-creation
		authRef.current = auth;
		sdkRef.current = instance;

		// Check if we're returning from an OAuth callback
		const url = new URL(window.location.href);
		const hasCode = url.searchParams.has("code");
		const authService = localStorage.getItem("auth_in_progress");

		if (hasCode && authService === "spotify") {
			console.log("🎵 Processing Spotify OAuth callback...");
			// Clear the auth service marker
			localStorage.removeItem("auth_in_progress");

			instance
				.authenticate()
				.then(({ authenticated }) => {
					if (authenticated) {
						setSdk(instance);
						setIsAuthenticated(true);
						console.log("✅ Spotify authentication successful");
						// Clean up URL
						window.history.replaceState({}, document.title, window.location.pathname);
					}
				})
				.catch((err) => {
					console.error("[useSpotify] Auth failed:", err);
					setIsAuthenticated(false);
					window.history.replaceState({}, document.title, window.location.pathname);
				});
		} else {
			// Check for existing token
			instance
				.getAccessToken()
				.then((token) => {
					if (token && token.access_token) {
						setSdk(instance);
						setIsAuthenticated(true);
						console.log("✅ Found existing Spotify token");
					} else {
						setIsAuthenticated(false);
					}
				})
				.catch(() => {
					setIsAuthenticated(false);
					console.log("[useSpotify] No existing token found");
				});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []); // Only run once on mount to prevent endless loop

	const login = () => {
		// Store expected service before redirecting
		localStorage.setItem("auth_in_progress", "spotify");

		// Use existing SDK instance if available
		if (sdkRef.current && authRef.current) {
			sdkRef.current.authenticate(); // This will trigger the redirect
		} else {
			// Fallback: create new instance
			const auth = new AuthorizationCodeWithPKCEStrategy(clientId, redirectUri, scopes);
			const instance = new SpotifyApi(auth, config);
			instance.authenticate();
		}
	};

	return { sdk, isAuthenticated, login };
};
