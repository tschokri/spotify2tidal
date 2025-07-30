import { useEffect, useRef, useState } from "react";
import { AuthorizationCodeWithPKCEStrategy, SpotifyApi, type SdkOptions } from "@spotify/web-api-ts-sdk";

export const useSpotify = (clientId: string, redirectUri: string, scopes: string[], config?: SdkOptions) => {
	const [sdk, setSdk] = useState<SpotifyApi | null>(null);
	const [isAuthenticated, setIsAuthenticated] = useState(false);

	const authRef = useRef<AuthorizationCodeWithPKCEStrategy | null>(null);
	const sdkRef = useRef<SpotifyApi | null>(null);

	useEffect(() => {
		if (!authRef.current) {
			const auth = new AuthorizationCodeWithPKCEStrategy(clientId, redirectUri, scopes);
			authRef.current = auth;
			const instance = new SpotifyApi(auth, config);
			sdkRef.current = instance;

			const url = new URL(window.location.href);
			const hasCode = url.searchParams.has("code");

			if (hasCode) {
				instance
					.authenticate()
					.then(({ authenticated }) => {
						if (authenticated) {
							setSdk(instance);
							setIsAuthenticated(true);
							window.history.replaceState({}, document.title, window.location.pathname);
						}
					})
					.catch((err) => {
						console.error("[useSpotify] Auth failed:", err);
						window.history.replaceState({}, document.title, window.location.pathname);
					});
			} else {
				instance
					.getAccessToken()
					.then((token) => {
						if (token && token.access_token) {
							setSdk(instance);
							setIsAuthenticated(true);
						}
					})
					.catch(() => {
						console.log("[useSpotify] No existing token found");
					});
			}
		}
	}, [clientId, redirectUri, scopes, config]);

	const login = () => {
		if (authRef.current) {
			authRef.current.getOrCreateAccessToken();
		}
	};

	return { sdk, isAuthenticated, login };
};
