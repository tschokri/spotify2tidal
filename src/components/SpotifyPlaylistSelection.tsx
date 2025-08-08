import type { SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import type { NavigateFunction } from "react-router-dom";

interface SpotifyPlaylistSelectionProps {
	playlists: SimplifiedPlaylist[];
	selectedPlaylists: Set<string>;
	tidalAuthenticated: boolean;
	handleTransferClick: () => void;
	navigate: NavigateFunction;
	togglePlaylistSelection: (playlistId: string) => void;
}

const SpotifyPlaylistSelection = (props: SpotifyPlaylistSelectionProps) => {
	return (
		<div className="app">
			<header style={{ padding: "1rem", textAlign: "center" }}>
				<h1>Select Your Spotify Playlists</h1>
				<p>{props.playlists.length} playlists found</p>
				{props.tidalAuthenticated && (
					<div
						style={{
							margin: "1rem 0",
							padding: "0.8rem",
							background: "#d4edda",
							border: "1px solid #c3e6cb",
							borderRadius: "6px",
							color: "#155724",
						}}
					>
						✅ Tidal is connected!
						<button
							onClick={() => props.navigate("/tidal-success")}
							style={{
								color: "#155724",
								marginLeft: "0.5rem",
								textDecoration: "underline",
								background: "none",
								border: "none",
								cursor: "pointer",
							}}
						>
							View Profile
						</button>
					</div>
				)}
				<div style={{ display: "flex", gap: "1rem", justifyContent: "center", alignItems: "center" }}>
					<button onClick={props.handleTransferClick} disabled={props.selectedPlaylists.size === 0}>
						{props.selectedPlaylists.size > 0
							? props.tidalAuthenticated
								? `Go to Transfer Page`
								: `Transfer ${props.selectedPlaylists.size} playlist${
										props.selectedPlaylists.size !== 1 ? "s" : ""
								  }`
							: "Select playlists to transfer"}
					</button>
				</div>
			</header>
			<div className="grid">
				{props.playlists.map((playlist) => (
					<div
						key={playlist.id}
						className={`playlist-card ${props.selectedPlaylists.has(playlist.id) ? "selected" : ""}`}
						onClick={() => props.togglePlaylistSelection(playlist.id)}
					>
						<img src={playlist.images[0]?.url} alt={playlist.name} className="playlist-image" />
						<div className="playlist-content">
							<div className="playlist-name">{playlist.name}</div>
							<div className="playlist-tracks">{playlist.tracks?.total} tracks</div>
						</div>
						{props.selectedPlaylists.has(playlist.id) && <div className="selection-indicator">✓</div>}
					</div>
				))}
			</div>
		</div>
	);
};

export default SpotifyPlaylistSelection;
