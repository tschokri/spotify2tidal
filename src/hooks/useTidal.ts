import { useEffect, useState, useRef } from "react";
import { init, initializeLogin, logout, credentialsProvider } from "@tidal-music/auth";

const STORAGE_KEY = "tidalAuthorizationCode";

interface TidalUser {
	id: string;
	username: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	countryCode: string;
}

export const useTidal = (clientId: string, scopes: string[]) => {
	const [isAuthenticated, setIsAuthenticated] = useState(false);
	const [isLoading, setIsLoading] = useState(true);
	const [user, setUser] = useState<TidalUser | null>(null);
	const initializedRef = useRef(false);
	const fetchingUserDataRef = useRef(false); // Add flag to prevent concurrent fetches

	// This effect checks for existing session ONLY - OAuth callbacks are handled by TidalCallback component
	useEffect(() => {
		// Only initialize once per component lifecycle
		if (initializedRef.current) return;
		initializedRef.current = true;

		const checkExistingAuth = async () => {
			setIsLoading(true);
			try {
				// Initialize the SDK
				await init({ clientId: clientId, credentialsStorageKey: STORAGE_KEY });

				// Only check for existing credentials, don't handle OAuth callbacks here
				const credentials = await credentialsProvider.getCredentials();
				if (credentials?.token) {
					setIsAuthenticated(true);
					console.log("✅ Found existing Tidal credentials");
					// Fetch user data only if we don't have it yet
					if (!user) {
						await fetchUserData();
					}
				} else {
					setIsAuthenticated(false);
					console.log("ℹ️ No existing Tidal credentials found");
				}
			} catch (err) {
				console.warn("Could not retrieve TIDAL credentials:", err);
				setIsAuthenticated(false);
			}
			setIsLoading(false);
		};

		checkExistingAuth();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []); // Only run once on mount to prevent endless loop

	const fetchUserData = async () => {
		// Prevent concurrent fetches
		if (fetchingUserDataRef.current) {
			console.log("🔄 User data fetch already in progress, skipping...");
			return;
		}

		try {
			fetchingUserDataRef.current = true;
			console.log("🔍 Fetching Tidal user data...");
			
			// Import the API client
			const { createAPIClient } = await import("@tidal-music/api");
			const api = createAPIClient(credentialsProvider);

			// Fetch user profile
			const response = await api.GET("/users/me");
			if (response.data) {
				setUser(response.data as TidalUser);
				console.log("✅ Tidal user data fetched:", response.data);
			}
		} catch (error) {
			console.error("❌ Failed to fetch Tidal user data:", error);
		} finally {
			fetchingUserDataRef.current = false;
		}
	};

	const login = async () => {
		try {
			// Store expected service before redirecting
			localStorage.setItem("auth_in_progress", "tidal");

			await init({
				clientId: clientId,
				credentialsStorageKey: STORAGE_KEY,
				scopes: scopes,
			});

			// Use /tidal-callback as the redirect URI for proper handling
			const callbackUri = `${window.location.origin}/tidal-callback`;
			const loginUrl = await initializeLogin({ redirectUri: callbackUri });

			console.log("🎵 Redirecting to Tidal login:", loginUrl);
			window.location.href = loginUrl;
		} catch (err) {
			console.error("Failed to start Tidal login:", err);
			localStorage.removeItem("auth_in_progress");
		}
	};

	const logoutUser = () => {
		logout();
		setIsAuthenticated(false);
		setUser(null);
		localStorage.removeItem("auth_in_progress");
		window.location.reload();
	};

	// Function to refresh authentication state (called after OAuth callback)
	const refreshAuthState = async () => {
		try {
			const credentials = await credentialsProvider.getCredentials();
			if (credentials?.token) {
				setIsAuthenticated(true);
				// Only fetch user data if not already being fetched
				if (!fetchingUserDataRef.current && !user) {
					await fetchUserData();
				}
				return true;
			} else {
				setIsAuthenticated(false);
				return false;
			}
		} catch (error) {
			console.error("Failed to refresh auth state:", error);
			setIsAuthenticated(false);
			return false;
		}
	};

	return {
		isAuthenticated,
		isLoading,
		user,
		login,
		logout: logoutUser,
		refreshAuthState, // Export this for use after callback
	};
};
