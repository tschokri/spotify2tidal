import { useSpotify } from "./hooks/useSpotify";
import { useTidal } from "./hooks/useTidal";
import { Scopes, type SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./App.css";
import SpotifyLogin from "./components/SpotifyLogin";
import SpotifyPlaylistSelection from "./components/SpotifyPlaylistSelection";
import TransferToTidal from "./components/TransferToTidal";
import { credentialsProvider } from "@tidal-music/auth";
import { APP_STATES, STORAGE_KEYS } from "./constants";
import type { AppState } from "./types";

const App = () => {
	const navigate = useNavigate();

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
	const [appState, setAppState] = useState<AppState>(APP_STATES.SPOTIFY_AUTH);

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

	useEffect(() => {
		if (selectedPlaylists.size > 0) {
			localStorage.setItem(STORAGE_KEYS.SELECTED_PLAYLISTS, JSON.stringify(Array.from(selectedPlaylists)));
		} else {
			localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		}
	}, [selectedPlaylists]);

	useEffect(() => {
		if (!isAuthenticated) {
			setAppState(APP_STATES.SPOTIFY_AUTH);
		} else if (selectedPlaylists.size > 0 && !tidalAuthenticated) {
			setAppState(APP_STATES.TIDAL_AUTH);
		} else if (tidalAuthenticated && isAuthenticated) {
			setAppState(APP_STATES.TRANSFER);
		} else {
			setAppState(APP_STATES.PLAYLIST_SELECTION);
		}
	}, [isAuthenticated, tidalAuthenticated, selectedPlaylists.size]);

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
				navigate("/tidal-success");
			}
		}
	};

	useEffect(() => {
		const fetchPlaylists = async () => {
			if (!sdk) return;

			try {
				console.log("🔍 Fetching all Spotify playlists...");
				const allPlaylists: SimplifiedPlaylist[] = [];
				let offset = 0;
				const limit = 50; // Maximum allowed by Spotify API

				while (true) {
					console.log(`📄 Fetching page ${Math.floor(offset / limit) + 1} (offset: ${offset})`);

					const response = await sdk.currentUser.playlists.playlists(limit, offset);

					console.log(`✅ Got ${response.items.length} playlists (total: ${response.total})`);
					allPlaylists.push(...response.items);

					// Check if we've got all playlists
					if (response.items.length < limit || allPlaylists.length >= response.total) {
						break;
					}

					offset += limit;

					// Small delay to be nice to Spotify's API
					await new Promise((resolve) => setTimeout(resolve, 100));
				}

				console.log(`🎉 Total playlists found: ${allPlaylists.length}`);
				setPlaylists(allPlaylists);
			} catch (error) {
				console.error("❌ Error fetching playlists:", error);
			}
		};
		if (isAuthenticated) fetchPlaylists();
	}, [sdk, isAuthenticated]);

	useEffect(() => {
		if (tidalAuthenticated) {
			console.log("Tidal is now authenticated!");
			const storedPlaylists = localStorage.getItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
			if (storedPlaylists) {
				const playlistIds = JSON.parse(storedPlaylists);
				console.log("Selected playlists ready for transfer:", playlistIds);
				console.log("Setting app state to TRANSFER");
			}
		}
	}, [tidalAuthenticated]);

	if (!isAuthenticated) {
		return <SpotifyLogin login={login} />;
	}

	if (!sdk || playlists.length === 0) {
		return <div style={{ padding: "2rem", textAlign: "center" }}>Loading playlists...</div>;
	}

	if (appState === APP_STATES.TRANSFER && tidalAuthenticated) {
		return <TransferToTidal credentialsProvider={credentialsProvider} spotifySdk={sdk} navigate={navigate} />;
	}

	return (
		<SpotifyPlaylistSelection
			handleTransferClick={handleTransferClick}
			selectedPlaylists={selectedPlaylists}
			navigate={navigate}
			playlists={playlists}
			tidalAuthenticated={tidalAuthenticated}
			togglePlaylistSelection={togglePlaylistSelection}
			clearAllSelections={clearAllSelections}
		/>
	);
};

export default App;
