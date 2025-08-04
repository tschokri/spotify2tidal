import { useSpotify } from "./hooks/useSpotify";
import { useTidal } from "./hooks/useTidalSDK";
import { Scopes, type SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { useEffect, useState } from "react";
import "./App.css";

type AppState = "spotify-auth" | "playlist-selection" | "tidal-auth" | "transfer";

const App = () => {
	const { sdk, isAuthenticated, login } = useSpotify(
		import.meta.env.VITE_SPOTIFY_CLIENT_ID,
		import.meta.env.VITE_REDIRECT_TARGET,
		Scopes.playlistRead
	);

	const { isAuthenticated: tidalAuthenticated, login: tidalLogin } = useTidal(
		import.meta.env.VITE_TIDAL_CLIENT_ID,
		import.meta.env.VITE_TIDAL_REDIRECT_TARGET,
		["user.read", "playlists.write"]
	);

	const [playlists, setPlaylists] = useState<SimplifiedPlaylist[]>([]);
	const [selectedPlaylists, setSelectedPlaylists] = useState<Set<string>>(new Set());
	const [appState, setAppState] = useState<AppState>("spotify-auth");

	// Determine current app state based on authentication status
	useEffect(() => {
		if (!isAuthenticated) {
			setAppState("spotify-auth");
		} else if (!tidalAuthenticated) {
			setAppState("playlist-selection");
		} else {
			setAppState("transfer");
		}
	}, [isAuthenticated, tidalAuthenticated]);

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

	const handleTransferClick = () => {
		if (selectedPlaylists.size > 0) {
			console.log("Starting transfer process for playlists:", Array.from(selectedPlaylists));
			// Store selected playlists in localStorage for after Tidal auth
			localStorage.setItem("selectedPlaylists", JSON.stringify(Array.from(selectedPlaylists)));
			// Initiate Tidal authentication
			tidalLogin();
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

	// Handle return from Tidal auth
	useEffect(() => {
		if (tidalAuthenticated && appState === "transfer") {
			// For debugging purposes, show success and return to playlist selection
			console.log("Both Spotify and Tidal are authenticated!");
			const storedPlaylists = localStorage.getItem("selectedPlaylists");
			if (storedPlaylists) {
				const playlistIds = JSON.parse(storedPlaylists);
				console.log("Selected playlists for transfer:", playlistIds);
				// Clear stored selection
				localStorage.removeItem("selectedPlaylists");
				// For debugging, redirect back to playlist selection after a delay
				setTimeout(() => {
					setAppState("playlist-selection");
				}, 3000);
			}
		}
	}, [tidalAuthenticated, appState]);

	if (!isAuthenticated) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>Spotify to Tidal Transfer</h1>
				<p>Connect your Spotify account to view your playlists</p>
				<button onClick={login}>Login with Spotify</button>
			</div>
		);
	}

	if (!sdk || playlists.length === 0) {
		return <div style={{ padding: "2rem", textAlign: "center" }}>Loading playlists...</div>;
	}

	if (appState === "transfer" && tidalAuthenticated) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>✅ Authentication Complete!</h1>
				<p>Both Spotify and Tidal accounts are connected.</p>
				<p>Transfer process would begin here...</p>
				<p style={{ color: "#646cff" }}>Redirecting back to playlist selection in 3 seconds...</p>
			</div>
		);
	}

	return (
		<div className="app">
			<header style={{ padding: "1rem", textAlign: "center" }}>
				<h1>Your Spotify Playlists</h1>
				<p>{playlists.length} playlists found</p>
				<div style={{ display: "flex", gap: "1rem", justifyContent: "center", alignItems: "center" }}>
					<button onClick={handleTransferClick} disabled={selectedPlaylists.size === 0}>
						{selectedPlaylists.size > 0
							? `Transfer ${selectedPlaylists.size} playlist${selectedPlaylists.size !== 1 ? "s" : ""}`
							: "Select playlists to transfer"}
					</button>
					<button
						onClick={() => {
							console.log("Tidal Client ID:", import.meta.env.VITE_TIDAL_CLIENT_ID);
							console.log("Redirect URI:", import.meta.env.VITE_REDIRECT_TARGET);
						}}
						style={{ fontSize: "0.8rem", padding: "0.4rem 0.8rem" }}
					>
						Debug Config
					</button>
				</div>
			</header>
			<div className="grid">
				{playlists.map((playlist) => (
					<div
						key={playlist.id}
						className={`playlist-card ${selectedPlaylists.has(playlist.id) ? "selected" : ""}`}
						onClick={() => togglePlaylistSelection(playlist.id)}
					>
						<img src={playlist.images[0]?.url} alt={playlist.name} className="playlist-image" />
						<div className="playlist-content">
							<div className="playlist-name">{playlist.name}</div>
							<div className="playlist-tracks">{playlist.tracks?.total} tracks</div>
						</div>
						{selectedPlaylists.has(playlist.id) && <div className="selection-indicator">✓</div>}
					</div>
				))}
			</div>
		</div>
	);
};

export default App;
