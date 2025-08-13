import type { SpotifyPlaylistSelectionProps } from "../types";

const SpotifyPlaylistSelection = (props: SpotifyPlaylistSelectionProps) => {
	return (
		<div className="app">
			<header style={{ padding: "1rem", textAlign: "center" }}>
				<h1>Select Your Spotify Playlists</h1>
				<p>{props.playlists.length} playlists found</p>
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
					{props.selectedPlaylists.size > 0 && (
						<button
							onClick={props.clearAllSelections}
							style={{ backgroundColor: "#f44336", color: "white" }}
						>
							Clear All ({props.selectedPlaylists.size})
						</button>
					)}
				</div>
			</header>
			<div className="grid">
				{props.playlists.map((playlist) => {
					const hasImages = playlist.images && playlist.images.length > 0;
					const imageUrl = hasImages ? playlist.images[0].url : null;

					return (
						<div
							key={playlist.id}
							className={`playlist-card ${props.selectedPlaylists.has(playlist.id) ? "selected" : ""}`}
							onClick={() => props.togglePlaylistSelection(playlist.id)}
						>
							{imageUrl ? (
								<img src={imageUrl} alt={playlist.name} className="playlist-image" />
							) : (
								<div className="placeholder-image">No Image</div>
							)}
							<div className="playlist-content">
								<div className="playlist-name">{playlist.name}</div>
								<div className="playlist-tracks">{playlist.tracks?.total} tracks</div>
							</div>
							{props.selectedPlaylists.has(playlist.id) && <div className="selection-indicator">✓</div>}
						</div>
					);
				})}
			</div>
		</div>
	);
};

export default SpotifyPlaylistSelection;
