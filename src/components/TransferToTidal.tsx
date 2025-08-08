import type { SpotifyApi } from "@spotify/web-api-ts-sdk";
import { createAPIClient } from "@tidal-music/api";
import { credentialsProvider } from "@tidal-music/auth";

interface TransferToTidalProps {
	credentialsProvider: typeof credentialsProvider;
	spotifySdk: SpotifyApi;
}

type Track = {
	isrc: string;
	id?: string;
};

type SpotifyPlaylist = {
	name: string;
	description: string;
	visibility: "PUBLIC" | "UNLISTED";
	tracks: Track[];
};

const TransferToTidal = (props: TransferToTidalProps) => {
	const selectedPlaylistIds = JSON.parse(localStorage.getItem("selectedPlaylists") || "[]") as string[];

	const parseSpotifyPlaylists = async () => {
		const playlists: SpotifyPlaylist[] = [];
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
				visibility: playlist.public ? "PUBLIC" : "UNLISTED",
				tracks: validTracks,
			};

			playlists.push(spotifyPlaylist);
			return spotifyPlaylist;
		});
		return Promise.all(promises);
	};

	const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	const transferToTidal = async () => {
		const playlists: SpotifyPlaylist[] = await parseSpotifyPlaylists();
		console.log("📋 Parsed playlists:", playlists);

		if (playlists.length === 0) {
			alert("No playlists to transfer");
			return;
		}

		const tidalApi = createAPIClient(props.credentialsProvider);

		for (const playlist of playlists) {
			try {
				console.log(`🎵 Processing playlist: ${playlist.name}`);
				console.log(`📊 Tracks to search: ${playlist.tracks.length}`);

				// Create playlist on Tidal
				const tidalPlaylist = await tidalApi.POST("/playlists", {
					params: { query: { countryCode: "DE" } },
					body: {
						data: {
							attributes: {
								name: playlist.name,
								description: playlist.description,
								accessType: playlist.visibility,
							},
							type: "playlists",
						},
					},
				});

				console.log("✅ Tidal playlist created:", tidalPlaylist.data);

				const tidalPlaylistId = tidalPlaylist.data?.data?.id;
				if (!tidalPlaylistId) {
					console.error("❌ Could not extract playlist ID from response");
					continue;
				}

				console.log(`📝 Created playlist "${playlist.name}" with ID: ${tidalPlaylistId}`);

				// Search for tracks with slower rate limiting
				const tidalTrackIds: { id: string; type: "tracks" }[] = [];
				let foundCount = 0;
				let notFoundCount = 0;

				for (const track of playlist.tracks) {
					try {
						console.log(`🔍 Searching for ISRC: ${track.isrc}`);

						const searchResult = await tidalApi.GET("/tracks", {
							params: {
								query: { "filter[isrc]": [track.isrc], countryCode: "DE" },
							},
						});

						const foundTrackId = searchResult.data?.data?.[0]?.id;
						if (foundTrackId) {
							tidalTrackIds.push({ id: foundTrackId, type: "tracks" });
							foundCount++;
							console.log(`✅ Found track ID: ${foundTrackId} for ISRC: ${track.isrc}`);
						} else {
							notFoundCount++;
							console.log(`❌ No track found for ISRC: ${track.isrc}`);
						}

						// Slower delay to avoid rate limiting
						await delay(500);
					} catch (searchError) {
						console.error(`❌ Error searching for track ${track.isrc}:`, searchError);
						notFoundCount++;

						// Longer delay if we get an error (likely rate limit)
						await delay(1000);
					}
				}

				console.log(`📊 Track search complete: ${foundCount} found, ${notFoundCount} not found`);
				console.log("🎵 Tracks to add:", tidalTrackIds);

				if (tidalTrackIds.length === 0) {
					console.warn(`⚠️ No tracks found for playlist "${playlist.name}"`);
					continue;
				}

				// Add tracks in chunks of maximum 20 (Tidal's limit)
				const CHUNK_SIZE = 20;
				for (let i = 0; i < tidalTrackIds.length; i += CHUNK_SIZE) {
					const chunk = tidalTrackIds.slice(i, i + CHUNK_SIZE);
					const chunkNumber = Math.floor(i / CHUNK_SIZE) + 1;
					const totalChunks = Math.ceil(tidalTrackIds.length / CHUNK_SIZE);

					console.log(`📦 Adding chunk ${chunkNumber}/${totalChunks}: ${chunk.length} tracks`);
					console.log("📦 Chunk data:", chunk);

					try {
						const addResult = await tidalApi.POST("/playlists/{id}/relationships/items", {
							params: {
								query: { countryCode: "DE" },
								path: { id: tidalPlaylistId },
							},
							body: {
								data: chunk,
							},
						});

						console.log(`✅ Added chunk ${chunkNumber}/${totalChunks} successfully`);
						console.log("✅ Add tracks response:", addResult);
					} catch (addError) {
						console.error(`❌ Error adding chunk ${chunkNumber}:`, addError);
						// Narrow addError to any to access response safely
						const errorWithResponse = addError as { response?: { status?: number; data?: unknown } };
						console.error("❌ Error details:", errorWithResponse.response?.data);

						// If we get rate limited, wait longer before retrying
						if (errorWithResponse.response?.status === 429) {
							console.log("⏳ Rate limited, waiting 5 seconds...");
							await delay(5000);

							// Retry the chunk once
							try {
								console.log(`🔄 Retrying chunk ${chunkNumber}...`);
								const retryResult = await tidalApi.POST("/playlists/{id}/relationships/items", {
									params: {
										query: { countryCode: "DE" },
										path: { id: tidalPlaylistId },
									},
									body: {
										data: chunk,
									},
								});
								console.log(`✅ Retry successful for chunk ${chunkNumber}`);
							} catch (retryError) {
								console.error(`❌ Retry failed for chunk ${chunkNumber}:`, retryError);
							}
						}
					}

					// Wait between chunks to avoid rate limiting
					await delay(1000);
				}

				// Longer delay between playlists
				await delay(2000);

				console.log(`🎉 Completed playlist: ${playlist.name}`);
			} catch (error) {
				console.error(`❌ Failed to transfer playlist ${playlist.name}:`, error);

				// Wait longer if there's an error
				await delay(3000);
			}
		}

		console.log("🏁 Transfer process completed");
	};

	return (
		<div>
			<h2>Selected Playlists</h2>
			<ul>
				{Array.from(selectedPlaylistIds).map((playlistId) => (
					<li key={playlistId}>{playlistId}</li>
				))}
			</ul>
			<button onClick={transferToTidal}>Transfer to TIDAL</button>
		</div>
	);
};

export default TransferToTidal;
