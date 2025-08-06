/**
 * Tidal Authentication Service using official Tidal SDK
 * Following the pattern from Tidal's official examples
 */

import { init, initializeLogin, finalizeLogin, logout, credentialsProvider } from "@tidal-music/auth";
import { createAPIClient } from "@tidal-music/api";

export interface TidalUser {
	id: string;
	username: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	countryCode: string;
	created: string;
	picture?: string;
}

export interface TidalCredentials {
	accessToken: string;
	refreshToken?: string;
	expiresAt: number;
	scopes: string[];
}

export class TidalAuthService {
	private clientId: string;
	private redirectUri: string;
	private scopes: string[];
	private readonly storageKey = "tidal-credentials";
	private initialized = false;

	constructor(clientId: string, redirectUri: string, scopes: string[] = ["user.read", "playlists.write"]) {
		this.clientId = clientId;
		this.redirectUri = redirectUri;
		this.scopes = scopes;
	}

	/**
	 * Initialize the Tidal SDK - following the official example pattern
	 */
	private async initialize(): Promise<void> {
		if (this.initialized) {
			return;
		}

		console.log("🔧 Initializing Tidal SDK...");
		console.log("Client ID:", this.clientId);
		console.log("Redirect URI:", this.redirectUri);
		console.log("Scopes:", this.scopes);

		await init({
			clientId: this.clientId,
			credentialsStorageKey: this.storageKey,
			scopes: this.scopes,
		});

		this.initialized = true;
		console.log("✅ Tidal SDK initialized successfully");
	}

	/**
	 * Start the OAuth authorization flow - following the official example
	 */
	async startAuthFlow(): Promise<void> {
		await this.initialize();

		console.log("🚀 Starting Tidal login flow...");

		try {
			const loginUrl = await initializeLogin({
				redirectUri: this.redirectUri,
			});

			console.log("Auth URL generated:", loginUrl);
			console.log("Redirecting to Tidal...");

			// Redirect to Tidal authorization
			window.location.href = loginUrl;
		} catch (error) {
			console.error("❌ Error generating login URL:", error);
			throw error;
		}
	}

	/**
	 * Test auth URL generation without redirecting (for debugging)
	 */
	async testAuthUrlGeneration(): Promise<string> {
		await this.initialize();

		console.log("🧪 Testing Tidal auth URL generation...");
		console.log("Config:", {
			clientId: this.clientId,
			redirectUri: this.redirectUri,
			scopes: this.scopes,
		});

		try {
			const loginUrl = await initializeLogin({
				redirectUri: this.redirectUri,
			});

			console.log("✅ Auth URL generated successfully:", loginUrl);
			return loginUrl;
		} catch (error) {
			console.error("❌ Error generating auth URL:", error);
			throw error;
		}
	}

	/**
	 * Handle the authorization callback - following the official example
	 */
	async handleCallback(): Promise<TidalCredentials | null> {
		await this.initialize();

		console.log("🔄 Processing Tidal auth callback...");
		console.log("Current URL:", window.location.href);
		console.log("Search params:", window.location.search);

		// Parse URL parameters to check for specific Tidal callback params
		const urlParams = new URLSearchParams(window.location.search);
		const code = urlParams.get("code");
		const state = urlParams.get("state");
		const error = urlParams.get("error");

		console.log("URL parameters:", {
			code: code ? `${code.substring(0, 10)}...` : null,
			state: state,
			error: error,
		});

		if (error) {
			console.error("❌ Tidal auth error:", error);
			throw new Error(`Tidal authentication error: ${error}`);
		}

		if (window.location.search.length > 0) {
			try {
				console.log("Calling finalizeLogin...");
				await finalizeLogin(window.location.search);
				console.log("✅ finalizeLogin completed successfully");

				// Get credentials from the provider
				const credentials = await credentialsProvider.getCredentials();
				console.log("Credentials:", credentials);

				if (credentials && credentials.token) {
					console.log("✅ Tidal authentication successful");

					// Convert to our format
					const tidalCredentials: TidalCredentials = {
						accessToken: credentials.token,
						refreshToken: undefined, // Not provided by the SDK
						expiresAt: credentials.expires ? credentials.expires : Date.now() + 3600 * 1000,
						scopes: this.scopes,
					};

					return tidalCredentials;
				}
			} catch (error) {
				console.error("❌ Error in finalizeLogin:", error);
				throw error;
			}
		}

		return null;
	}

	/**
	 * Get current user information using the official API client
	 */
	async getCurrentUser(): Promise<TidalUser | null> {
		try {
			console.log("🔄 Fetching Tidal user info...");

			// Create API client using the credentials provider
			const api = createAPIClient(credentialsProvider);

			// Use the correct endpoint
			const response = await api.GET("/users/me");

			if (response.data) {
				console.log("✅ Tidal user info:", response.data);
				return response.data as TidalUser;
			}

			return null;
		} catch (error) {
			console.error("❌ Error fetching user profile:", error);
			return null;
		}
	}

	/**
	 * Get stored credentials using the official credentials provider
	 */
	getStoredCredentials(): TidalCredentials | null {
		try {
			// This is async, but we'll handle it differently
			return null; // Will be handled by the credentials provider directly
		} catch (error) {
			console.error("❌ Error getting stored credentials:", error);
			return null;
		}
	}

	/**
	 * Check if user is authenticated using the official credentials provider
	 */
	async isAuthenticated(): Promise<boolean> {
		try {
			const credentials = await credentialsProvider.getCredentials();
			return !!(credentials && credentials.token);
		} catch (error) {
			console.error("❌ Error checking authentication:", error);
			return false;
		}
	}

	/**
	 * Logout user using the official SDK
	 */
	logout(): void {
		console.log("🚪 Logging out from Tidal");
		logout();
	}

	/**
	 * Clear stored credentials
	 */
	clearCredentials(): void {
		logout();
	}

	/**
	 * Get the current auth configuration for debugging
	 */
	getAuthConfig() {
		return {
			clientId: this.clientId,
			redirectUri: this.redirectUri,
			scopes: this.scopes,
			initialized: this.initialized,
		};
	}

	/**
	 * Manually construct auth URL for comparison (debugging)
	 */
	async getManualAuthUrl(): Promise<string> {
		await this.initialize();

		// Generate state and code challenge manually for comparison
		const state = Math.random().toString(36).substring(2);
		const codeVerifier = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);

		// Simple base64url encoding for code challenge
		const encoder = new TextEncoder();
		const data = encoder.encode(codeVerifier);
		const digest = await crypto.subtle.digest("SHA-256", data);
		const codeChallenge = btoa(String.fromCharCode(...new Uint8Array(digest)))
			.replace(/\+/g, "-")
			.replace(/\//g, "_")
			.replace(/=/g, "");

		const params = new URLSearchParams({
			client_id: this.clientId,
			redirect_uri: this.redirectUri,
			response_type: "code",
			scope: this.scopes.join(" "),
			state: state,
			code_challenge: codeChallenge,
			code_challenge_method: "S256",
		});

		const manualUrl = `https://auth.tidal.com/v1/oauth2/authorize?${params.toString()}`;
		console.log("Manual auth URL:", manualUrl);
		return manualUrl;
	}
}
