import { useEffect, useRef, useState } from "react";
import { init, initializeLogin, finalizeLogin, logout, credentialsProvider } from "@tidal-music/auth";

interface TidalAuth {
	isAuthenticated: boolean;
	login: () => void;
	logout: () => void;
	accessToken: string | null;
}

export const useTidal = (clientId: string, redirectUri: string, scopes: string[]): TidalAuth => {
	const [isAuthenticated, setIsAuthenticated] = useState(false);
	const [accessToken, setAccessToken] = useState<string | null>(null);
	const authStartedRef = useRef(false);
	const [isInitialized, setIsInitialized] = useState(false);

	useEffect(() => {
		const initializeTidalSDK = async () => {
			try {
				await init({
					clientId,
					credentialsStorageKey: "tidal-credentials",
					scopes: scopes,
				});

				console.log("✅ Tidal SDK initialized successfully");
				setIsInitialized(true);

				try {
					const existingCredentials = await credentialsProvider.getCredentials();
					if (existingCredentials && existingCredentials.token) {
						setAccessToken(existingCredentials.token);
						setIsAuthenticated(true);
						console.log("✅ Found existing Tidal credentials");
					}
				} catch {
					console.log("No existing credentials found");
				}
			} catch (error) {
				console.error("❌ Error initializing Tidal SDK:", error);
			}
		};

		initializeTidalSDK();
	}, [clientId, redirectUri, scopes]);

	useEffect(() => {
		const handleAuthCallback = async () => {
			if (!isInitialized) return;

			const url = new URL(window.location.href);
			const queryString = url.search;

			if (queryString && queryString.includes("code=")) {
				console.log("Processing Tidal auth callback...");
				try {
					await finalizeLogin(queryString);

					// Get credentials after successful login
					const credentials = await credentialsProvider.getCredentials();
					if (credentials && credentials.token) {
						setAccessToken(credentials.token);
						setIsAuthenticated(true);
						console.log("✅ Tidal authentication successful");
					}

					// Clean up URL
					window.history.replaceState({}, document.title, window.location.pathname);
				} catch (error) {
					console.error("❌ Error finalizing Tidal login:", error);
					const errorMessage = error instanceof Error ? error.message : "Unknown error";
					alert(`Tidal authentication failed: ${errorMessage}`);
				}
			}
		};

		handleAuthCallback();
	}, [isInitialized]);

	const login = async () => {
		if (authStartedRef.current) return;

		if (!isInitialized) {
			alert("❌ Tidal SDK is not initialized yet. Please wait a moment and try again.");
			return;
		}

		authStartedRef.current = true;

		try {
			console.log("Starting Tidal login flow...");

			const authUrl = await initializeLogin({
				redirectUri,
			});

			console.log("Redirecting to Tidal auth:", authUrl);
			window.location.href = authUrl;
		} catch (error) {
			console.error("❌ Error starting Tidal login:", error);
			authStartedRef.current = false;
			const errorMessage = error instanceof Error ? error.message : "Unknown error";
			alert(
				`Failed to start Tidal authentication: ${errorMessage}\n\nThis might be due to an invalid client ID. Please check your Tidal app configuration.`
			);
		}
	};

	const handleLogout = () => {
		try {
			logout();
			setIsAuthenticated(false);
			setAccessToken(null);
			authStartedRef.current = false;
			console.log("✅ Tidal logout successful");
		} catch (error) {
			console.error("❌ Error during Tidal logout:", error);
		}
	};

	return {
		isAuthenticated,
		login,
		logout: handleLogout,
		accessToken,
	};
};
