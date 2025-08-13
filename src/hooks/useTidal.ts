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
	const fetchingUserDataRef = useRef(false);

	useEffect(() => {
		if (initializedRef.current) return;
		initializedRef.current = true;

		const checkExistingAuth = async () => {
			setIsLoading(true);
			try {
				await init({ clientId: clientId, credentialsStorageKey: STORAGE_KEY });

				const credentials = await credentialsProvider.getCredentials();
				if (credentials?.token) {
					setIsAuthenticated(true);
					console.log("Found existing Tidal credentials");
					if (!user) {
						await fetchUserData();
					}
				} else {
					setIsAuthenticated(false);
					console.log("No existing Tidal credentials found");
				}
			} catch (err) {
				console.warn("Could not retrieve TIDAL credentials:", err);
				setIsAuthenticated(false);
			}
			setIsLoading(false);
		};

		checkExistingAuth();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const fetchUserData = async () => {
		if (fetchingUserDataRef.current) {
			console.log("User data fetch already in progress, skipping...");
			return;
		}

		try {
			fetchingUserDataRef.current = true;
			console.log("Fetching Tidal user data...");
			// Import the API client
			const { createAPIClient } = await import("@tidal-music/api");
			const api = createAPIClient(credentialsProvider);

			const response = await api.GET("/users/me");
			if (response.data) {
				setUser(response.data as TidalUser);
				console.log("Tidal user data fetched:", response.data);
			}
		} catch (error) {
			console.error("Failed to fetch Tidal user data:", error);
		} finally {
			fetchingUserDataRef.current = false;
		}
	};

	const login = async () => {
		try {
			localStorage.setItem("auth_in_progress", "tidal");

			await init({
				clientId: clientId,
				credentialsStorageKey: STORAGE_KEY,
				scopes: scopes,
			});

			const callbackUri = `${window.location.origin}/tidal-callback`;
			const loginUrl = await initializeLogin({ redirectUri: callbackUri });

			console.log("Redirecting to Tidal login:", loginUrl);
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

	const refreshAuthState = async () => {
		try {
			const credentials = await credentialsProvider.getCredentials();
			if (credentials?.token) {
				setIsAuthenticated(true);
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
		refreshAuthState,
	};
};
