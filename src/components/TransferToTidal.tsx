import type { SpotifyApi } from "@spotify/web-api-ts-sdk";
import { credentialsProvider } from "@tidal-music/auth";

interface TransferToTidalProps {
	credentialsProvider: typeof credentialsProvider;
	spotifySdk: SpotifyApi;
}

type Track = {
	isrc: string;
};

type SpotifyPlaylist = {
	name: string;
	description: string;
	visibility: "PUBLIC" | "PRIVATE";
	tracks: Track[];
};

const TransferToTidal = (props: TransferToTidalProps) => {
	const selectedPlaylistIds = JSON.parse(localStorage.getItem("selectedPlaylists") || "[]") as string[];
	const playlists: SpotifyPlaylist[] = [];
	const parseSpotifyPlaylists = async () => {
		const promises = selectedPlaylistIds.map(async (id) => {
			const playlist = await props.spotifySdk.playlists.getPlaylist(id);
			const tracks = playlist.tracks.items;
			const validTracks = tracks
				.filter((item) => {
					return (
						item.track &&
						item.track.type === "track" &&
						item.track.external_ids?.isrc &&
						item.track.external_ids.isrc.length > 0
					);
				})
				.map((item) => ({
					isrc: item.track?.external_ids?.isrc || "",
				}));

			const spotifyPlaylist: SpotifyPlaylist = {
				name: playlist.name,
				description: playlist.description || "",
				visibility: playlist.public ? "PUBLIC" : "PRIVATE",
				tracks: validTracks,
			};

			playlists.push(spotifyPlaylist);
			return spotifyPlaylist;
		});

		await Promise.all(promises);
		console.log("Playlists to transfer:", playlists);
	};

	return (
		<div>
			<h2>Selected Playlists</h2>
			<ul>
				{Array.from(selectedPlaylistIds).map((playlistId) => (
					<li key={playlistId}>{playlistId}</li>
				))}
			</ul>
			<button onClick={parseSpotifyPlaylists}>Test Transfer</button>
		</div>
	);
};

export default TransferToTidal;
