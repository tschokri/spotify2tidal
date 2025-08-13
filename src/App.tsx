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

	// Save selected playlists to localStorage whenever they change
	useEffect(() => {
		if (selectedPlaylists.size > 0) {
			localStorage.setItem(STORAGE_KEYS.SELECTED_PLAYLISTS, JSON.stringify(Array.from(selectedPlaylists)));
		} else {
			localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		}
	}, [selectedPlaylists]);

	// Determine current app state based on authentication status
	useEffect(() => {
		if (!isAuthenticated) {
			setAppState(APP_STATES.SPOTIFY_AUTH);
		} else if (selectedPlaylists.size > 0 && !tidalAuthenticated) {
			// Only require Tidal auth if playlists are selected for transfer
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
				// Initiate Tidal authentication
				tidalLogin();
			} else {
				// Both services are authenticated, redirect to success page
				navigate("/tidal-success");
			}
		}
	};

	useEffect(() => {
		const fetchPlaylists = async () => {
			if (sdk) {
				const data = await sdk.currentUser.playlists.playlists();
				setPlaylists(data.items);
			}
		};
		if (isAuthenticated) fetchPlaylists();
	}, [sdk, isAuthenticated]);

	// Handle return from Tidal auth - set app state to transfer
	useEffect(() => {
		if (tidalAuthenticated) {
			console.log("✅ Tidal is now authenticated!");
			const storedPlaylists = localStorage.getItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
			if (storedPlaylists) {
				const playlistIds = JSON.parse(storedPlaylists);
				console.log("Selected playlists ready for transfer:", playlistIds);
				// Don't redirect to success page immediately
				// Let the app state logic handle showing the transfer component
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
