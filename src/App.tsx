import { useSpotify } from "./hooks/useSpotify";
import { useTidal } from "./hooks/useTidal";
import { Scopes, type SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom"; // Add this import
import "./App.css";
import SpotifyLogin from "./components/SpotifyLogin";
import SpotifyPlaylistSelection from "./components/SpotifyPlaylistSelection";

type AppState = "spotify-auth" | "playlist-selection" | "tidal-auth" | "transfer";

const App = () => {
	const navigate = useNavigate(); // Add this

	const { sdk, isAuthenticated, login } = useSpotify(
		import.meta.env.VITE_SPOTIFY_CLIENT_ID,
		import.meta.env.VITE_REDIRECT_TARGET,
		Scopes.playlistRead
	);

	const {
		isAuthenticated: tidalAuthenticated,
		user: tidalUser,
		login: tidalLogin,
	} = useTidal(import.meta.env.VITE_TIDAL_CLIENT_ID, import.meta.env.VITE_TIDAL_REDIRECT_TARGET, [
		"user.read",
		"playlists.write",
	]);

	const [playlists, setPlaylists] = useState<SimplifiedPlaylist[]>([]);
	const [selectedPlaylists, setSelectedPlaylists] = useState<Set<string>>(new Set());
	const [appState, setAppState] = useState<AppState>("spotify-auth");

	// Determine current app state based on authentication status
	useEffect(() => {
		if (!isAuthenticated) {
			setAppState("spotify-auth");
		} else if (selectedPlaylists.size > 0 && !tidalAuthenticated) {
			// Only require Tidal auth if playlists are selected for transfer
			setAppState("tidal-auth");
		} else if (tidalAuthenticated && isAuthenticated) {
			setAppState("transfer");
		} else {
			setAppState("playlist-selection");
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

	const handleTransferClick = () => {
		if (selectedPlaylists.size > 0) {
			if (!tidalAuthenticated) {
				console.log("Starting transfer process for playlists:", Array.from(selectedPlaylists));
				// Store selected playlists in sessionStorage instead of localStorage
				sessionStorage.setItem("selectedPlaylists", JSON.stringify(Array.from(selectedPlaylists)));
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

	// Handle return from Tidal auth - redirect to success page
	useEffect(() => {
		if (tidalAuthenticated) {
			console.log("✅ Tidal is now authenticated!");
			const storedPlaylists = sessionStorage.getItem("selectedPlaylists");
			if (storedPlaylists) {
				const playlistIds = JSON.parse(storedPlaylists);
				console.log("Selected playlists ready for transfer:", playlistIds);
				// Clear the stored selection
				sessionStorage.removeItem("selectedPlaylists");
				// Redirect to success page
				navigate("/tidal-success");
			}
		}
	}, [tidalAuthenticated, navigate]);

	if (!isAuthenticated) {
		return <SpotifyLogin login={login} />;
	}

	if (!sdk || playlists.length === 0) {
		return <div style={{ padding: "2rem", textAlign: "center" }}>Loading playlists...</div>;
	}

	if (appState === "transfer" && tidalAuthenticated) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>✅ Authentication Complete!</h1>
				<p>Both Spotify and Tidal accounts are connected.</p>
				{tidalUser && (
					<div style={{ margin: "1rem 0", padding: "1rem", background: "#f5f5f5", borderRadius: "8px" }}>
						<h3>Connected as: {tidalUser.username}</h3>
						<button
							onClick={() => navigate("/tidal-success")}
							style={{
								color: "#007bff",
								textDecoration: "none",
								border: "1px solid #007bff",
								padding: "0.5rem 1rem",
								borderRadius: "4px",
								display: "inline-block",
								marginTop: "0.5rem",
								background: "white",
								cursor: "pointer",
							}}
						>
							View Tidal Profile Details →
						</button>
					</div>
				)}
				<p>Transfer process would begin here...</p>
				<button
					onClick={() => setAppState("playlist-selection")}
					style={{
						background: "#007bff",
						color: "white",
						padding: "0.8rem 1.5rem",
						border: "none",
						borderRadius: "6px",
						marginTop: "1rem",
						cursor: "pointer",
					}}
				>
					← Back to Playlist Selection
				</button>
			</div>
		);
	}

	return (
		<SpotifyPlaylistSelection
			handleTransferClick={handleTransferClick}
			selectedPlaylists={selectedPlaylists}
			navigate={navigate}
			playlists={playlists}
			tidalAuthenticated={tidalAuthenticated}
			togglePlaylistSelection={togglePlaylistSelection}
		/>
	);
};

export default App;
