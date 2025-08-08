import { createAPIClient } from "@tidal-music/api";
import { credentialsProvider } from "@tidal-music/auth";

interface TransferToTidalProps {
	credentialsProvider: typeof credentialsProvider;
}

const TransferToTidal = (props: TransferToTidalProps) => {
	const selectedPlaylistIds = JSON.parse(localStorage.getItem("selectedPlaylists") || "[]") as string[];
	const apiClient = createAPIClient(props.credentialsProvider);
	const testTransfer = async () => {
		await apiClient.POST("/playlists", {
			params: { query: { countryCode: "DE" } },
			body: {
				data: {
					attributes: {
						accessType: "PUBLIC",
						description: "playlist beschreibung",
						name: "testplaylist via api",
					},
					type: "playlists",
				},
			},
		});
	};

	return (
		<div>
			<h2>Selected Playlists</h2>
			<ul>
				{Array.from(selectedPlaylistIds).map((playlistId) => (
					<li key={playlistId}>{playlistId}</li>
				))}
			</ul>
			<button onClick={testTransfer}>Test Transfer</button>
		</div>
	);
};

export default TransferToTidal;
