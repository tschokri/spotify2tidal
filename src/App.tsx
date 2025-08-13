import { useSpotify } from "./hooks/useSpotify";
import { useTidal } from "./hooks/useTidal";
import { Scopes, type SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./App.css";
import SpotifyLogin from "./components/SpotifyLogin";
import SpotifyPlaylistSelection from "./components/SpotifyPlaylistSelection";
import TransferToTidal from "./components/TransferToTidal";
import { credentialsProvider } from "@tidal-music/auth";
import { STORAGE_KEYS } from "./constants";

const App = () => {
	const navigate = useNavigate();
	const location = useLocation();

	const { sdk, isAuthenticated, login } = useSpotify(
		import.meta.env.VITE_SPOTIFY_CLIENT_ID,
		import.meta.env.VITE_REDIRECT_TARGET,
		Scopes.playlistRead
	);

	const { isAuthenticated: tidalAuthenticated, login: tidalLogin } = useTidal(import.meta.env.VITE_TIDAL_CLIENT_ID, [
		"user.read",
		"playlists.write",
	]);

	const [playlists, setPlaylists] = useState<SimplifiedPlaylist[]>([]);
	const [selectedPlaylists, setSelectedPlaylists] = useState<Set<string>>(new Set());

	// Load selected playlists from localStorage on mount
	useEffect(() => {
		const storedPlaylists = localStorage.getItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		if (storedPlaylists) {
			try {
				const playlistIds = JSON.parse(storedPlaylists) as string[];
				setSelectedPlaylists(new Set(playlistIds));
			} catch (error) {
				console.error("Failed to parse stored playlists:", error);
				localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
			}
		}
	}, []);

	// Save selected playlists to localStorage
	useEffect(() => {
		if (selectedPlaylists.size > 0) {
			localStorage.setItem(STORAGE_KEYS.SELECTED_PLAYLISTS, JSON.stringify(Array.from(selectedPlaylists)));
		} else {
			localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		}
	}, [selectedPlaylists]);

	// Fetch playlists when authenticated
	useEffect(() => {
		const fetchPlaylists = async () => {
			if (!sdk || playlists.length > 0) return; // Don't fetch if already loaded

			try {
				console.log("🔍 Fetching all Spotify playlists...");
				const allPlaylists: SimplifiedPlaylist[] = [];
				let offset = 0;
				const limit = 50;

				while (true) {
					console.log(`📄 Fetching page ${Math.floor(offset / limit) + 1} (offset: ${offset})`);

					const response = await sdk.currentUser.playlists.playlists(limit, offset);

					console.log(`✅ Got ${response.items.length} playlists (total: ${response.total})`);
					allPlaylists.push(...response.items);

					if (response.items.length < limit || allPlaylists.length >= response.total) {
						break;
					}

					offset += limit;
					await new Promise((resolve) => setTimeout(resolve, 100));
				}

				console.log(`🎉 Total playlists found: ${allPlaylists.length}`);
				setPlaylists(allPlaylists);
			} catch (error) {
				console.error("❌ Error fetching playlists:", error);
			}
		};

		if (isAuthenticated) {
			fetchPlaylists();
		}
	}, [sdk, isAuthenticated, playlists.length]);

	// Only redirect to playlist selection if on root and authenticated
	useEffect(() => {
		if (isAuthenticated && location.pathname === "/") {
			navigate("/playlist-selection", { replace: true });
		}
	}, [isAuthenticated, location.pathname, navigate]);

	const togglePlaylistSelection = (playlistId: string) => {
		setSelectedPlaylists((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(playlistId)) {
				newSet.delete(playlistId);
			} else {
				newSet.add(playlistId);
			}
			return newSet;
		});
	};

	const clearAllSelections = () => {
		setSelectedPlaylists(new Set());
		localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
	};

	const handleTransferClick = () => {
		if (selectedPlaylists.size > 0) {
			if (!tidalAuthenticated) {
				console.log("Starting transfer process for playlists:", Array.from(selectedPlaylists));
				tidalLogin();
			} else {
				navigate("/transfer");
			}
		}
	};

	// Handle authentication states
	if (!isAuthenticated) {
		return <SpotifyLogin login={login} />;
	}

	// Show loading state while fetching playlists (only on initial load)
	if (!sdk || (playlists.length === 0 && location.pathname === "/")) {
		return <div style={{ padding: "2rem", textAlign: "center", color: "white" }}>Loading playlists...</div>;
	}

	// Render based on current route
	switch (location.pathname) {
		case "/":
			// This will redirect to /playlist-selection via useEffect above
			return null;

		case "/playlist-selection":
			return (
				<SpotifyPlaylistSelection
					handleTransferClick={handleTransferClick}
					selectedPlaylists={selectedPlaylists}
					playlists={playlists}
					tidalAuthenticated={tidalAuthenticated}
					togglePlaylistSelection={togglePlaylistSelection}
					clearAllSelections={clearAllSelections}
				/>
			);

		case "/transfer":
			if (!tidalAuthenticated) {
				// Redirect back to playlist selection if not authenticated with Tidal
				navigate("/playlist-selection", { replace: true });
				return null;
			}
			return <TransferToTidal credentialsProvider={credentialsProvider} spotifySdk={sdk} navigate={navigate} />;

		default:
			// Fallback to playlist selection for unknown routes
			navigate("/playlist-selection", { replace: true });
			return null;
	}
};

export default App;
