import { useSpotify } from "./hooks/useSpotify";
import { Scopes, type SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { useEffect, useState } from "react";
import "./App.css";

const App = () => {
	const { sdk, isAuthenticated, login } = useSpotify(
		import.meta.env.VITE_SPOTIFY_CLIENT_ID,
		import.meta.env.VITE_REDIRECT_TARGET,
		Scopes.playlistRead
	);
	const [playlists, setPlaylists] = useState<SimplifiedPlaylist[]>([]);
	const [selectedPlaylists, setSelectedPlaylists] = useState<Set<string>>(new Set());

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

	useEffect(() => {
		const fetchPlaylists = async () => {
			if (sdk) {
				const data = await sdk.currentUser.playlists.playlists();
				setPlaylists(data.items);
			}
		};
		if (isAuthenticated) fetchPlaylists();
	}, [sdk, isAuthenticated]);

	if (!isAuthenticated) {
		return (
			<div>
				<h1>Spotify Login</h1>
				<button onClick={login}>Login with Spotify</button>
			</div>
		);
	}

	if (!sdk || playlists.length === 0) return <div>Loading playlists...</div>;

	return (
		<div className="app">
			<header style={{ padding: "1rem", textAlign: "center" }}>
				<h1>Your Spotify Playlists</h1>
				<p>{playlists.length} playlists found</p>
				<button
					onClick={() => {
						if (selectedPlaylists.size > 0) {
							// Handle export logic here
						}
					}}
					disabled={selectedPlaylists.size === 0}
				>
					{selectedPlaylists.size > 0
						? `Transfer ${selectedPlaylists.size} playlist${selectedPlaylists.size !== 1 ? "s" : ""}`
						: "Select playlists to transfer"}
				</button>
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
