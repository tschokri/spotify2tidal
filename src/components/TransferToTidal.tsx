import type { PlaylistedTrack, Track } from "@spotify/web-api-ts-sdk";
import { createAPIClient } from "@tidal-music/api";
import type { TransferToTidalProps, SpotifyPlaylist, TrackISRC, TidalTrack } from "../types";
import { SPOTIFY_API, TIDAL_API, STORAGE_KEYS } from "../constants";

const TransferToTidal = (props: TransferToTidalProps) => {
	const selectedPlaylistIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.SELECTED_PLAYLISTS) || "[]") as string[];

	const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

	const isValidTrack = (item: PlaylistedTrack): boolean => {
		return Boolean(
			item.track &&
				item.track.type === "track" &&
				"external_ids" in item.track &&
				item.track.external_ids?.isrc &&
				item.track.external_ids.isrc.length > 0
		);
	};

	const extractTrackISRC = (item: PlaylistedTrack): TrackISRC => ({
		isrc: (item.track as Track).external_ids?.isrc || "",
	});

	const fetchAllPlaylistTracks = async (playlistId: string): Promise<PlaylistedTrack[]> => {
		let allTracks: PlaylistedTrack[] = [];
		let offset = 0;

		while (true) {
			const tracksPage = await props.spotifySdk.playlists.getPlaylistItems(
				playlistId,
				"US",
				undefined,
				SPOTIFY_API.TRACKS_LIMIT,
				offset
			);
			allTracks = allTracks.concat(tracksPage.items);

			if (tracksPage.items.length < SPOTIFY_API.TRACKS_LIMIT || allTracks.length >= tracksPage.total) {
				break;
			}

			offset += SPOTIFY_API.TRACKS_LIMIT;
			await delay(SPOTIFY_API.PAGINATION_DELAY);
		}

		return allTracks;
	};

	const parseSpotifyPlaylists = async (): Promise<SpotifyPlaylist[]> => {
		const promises = selectedPlaylistIds.map(async (id) => {
			const playlist = await props.spotifySdk.playlists.getPlaylist(id);
			const allTracks = await fetchAllPlaylistTracks(id);
			console.log(`Fetched ${allTracks.length} tracks for playlist "${playlist.name}"`);

			const validTracks = allTracks.filter(isValidTrack).map(extractTrackISRC);

			return {
				name: playlist.name,
				description: playlist.description || "",
				visibility: playlist.public ? ("PUBLIC" as const) : ("UNLISTED" as const),
				tracks: validTracks,
			} satisfies SpotifyPlaylist;
		});
		return Promise.all(promises);
	};

	const searchTidalTrack = async (tidalApi: any, isrc: string): Promise<string | null> => {
		try {
			console.log(`� Searching for ISRC: ${isrc}`);

			const searchResult = await tidalApi.GET("/tracks", {
				params: {
					query: { "filter[isrc]": [isrc], countryCode: TIDAL_API.COUNTRY_CODE },
				},
			});

			const foundTrackId = searchResult.data?.data?.[0]?.id;
			if (foundTrackId) {
				console.log(`Found track ID: ${foundTrackId} for ISRC: ${isrc}`);
				return foundTrackId;
			} else {
				console.log(`No track found for ISRC: ${isrc}`);
				return null;
			}
		} catch (searchError) {
			console.error(`Error searching for track ${isrc}:`, searchError);
			await delay(TIDAL_API.ERROR_DELAY);
			return null;
		}
	};

	const createTidalPlaylist = async (tidalApi: any, playlist: SpotifyPlaylist): Promise<string | null> => {
		try {
			const tidalPlaylist = await tidalApi.POST("/playlists", {
				params: { query: { countryCode: TIDAL_API.COUNTRY_CODE } },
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

			console.log("Tidal playlist created:", tidalPlaylist.data);

			const tidalPlaylistId = tidalPlaylist.data?.data?.id;
			if (!tidalPlaylistId) {
				console.error("Could not extract playlist ID from response");
				return null;
			}

			console.log(`Created playlist "${playlist.name}" with ID: ${tidalPlaylistId}`);
			return tidalPlaylistId;
		} catch (error) {
			console.error(`Failed to create playlist ${playlist.name}:`, error);
			return null;
		}
	};

	const addTracksToTidalPlaylist = async (
		tidalApi: any,
		playlistId: string,
		trackIds: TidalTrack[]
	): Promise<void> => {
		if (trackIds.length === 0) {
			console.warn(`⚠️ No tracks to add to playlist`);
			return;
		}

		// Add tracks in chunks of max 20 (Tidal's limit)
		for (let i = 0; i < trackIds.length; i += TIDAL_API.TRACKS_CHUNK_SIZE) {
			const chunk = trackIds.slice(i, i + TIDAL_API.TRACKS_CHUNK_SIZE);
			const chunkNumber = Math.floor(i / TIDAL_API.TRACKS_CHUNK_SIZE) + 1;
			const totalChunks = Math.ceil(trackIds.length / TIDAL_API.TRACKS_CHUNK_SIZE);

			console.log(`Adding chunk ${chunkNumber}/${totalChunks}: ${chunk.length} tracks`);

			try {
				await tidalApi.POST("/playlists/{id}/relationships/items", {
					params: {
						query: { countryCode: TIDAL_API.COUNTRY_CODE },
						path: { id: playlistId },
					},
					body: {
						data: chunk,
					},
				});

				console.log(`Added chunk ${chunkNumber}/${totalChunks} successfully`);
			} catch (addError) {
				console.error(`Error adding chunk ${chunkNumber}:`, addError);

				const errorWithResponse = addError as { response?: { status?: number; data?: unknown } };

				// If rate limited, wait longer before retrying
				if (errorWithResponse.response?.status === 429) {
					console.log("Rate limited, waiting 5 seconds...");
					await delay(TIDAL_API.RETRY_DELAY);

					// Retry chunk
					try {
						console.log(`Retrying chunk ${chunkNumber}...`);
						await tidalApi.POST("/playlists/{id}/relationships/items", {
							params: {
								query: { countryCode: TIDAL_API.COUNTRY_CODE },
								path: { id: playlistId },
							},
							body: {
								data: chunk,
							},
						});
						console.log(`Retry successful for chunk ${chunkNumber}`);
					} catch (retryError) {
						console.error(`Retry failed for chunk ${chunkNumber}:`, retryError);
					}
				}
			}

			// avoid rate limiting
			await delay(TIDAL_API.CHUNK_DELAY);
		}
	};

	const transferToTidal = async () => {
		const playlists = await parseSpotifyPlaylists();
		console.log("Parsed playlists:", playlists);

		if (playlists.length === 0) {
			alert("No playlists to transfer");
			return;
		}

		const tidalApi = createAPIClient(props.credentialsProvider);

		for (const playlist of playlists) {
			try {
				console.log(`Processing playlist: ${playlist.name}`);
				console.log(`Tracks to search: ${playlist.tracks.length}`);

				// Create playlist on Tidal
				const tidalPlaylistId = await createTidalPlaylist(tidalApi, playlist);
				if (!tidalPlaylistId) {
					continue;
				}

				// Search for tracks
				const tidalTrackIds: TidalTrack[] = [];
				let foundCount = 0;
				let notFoundCount = 0;

				for (const track of playlist.tracks) {
					const foundTrackId = await searchTidalTrack(tidalApi, track.isrc);
					if (foundTrackId) {
						tidalTrackIds.push({ id: foundTrackId, type: "tracks" });
						foundCount++;
					} else {
						notFoundCount++;
					}

					// Rate limit delay
					await delay(TIDAL_API.SEARCH_DELAY);
				}

				console.log(`Track search complete: ${foundCount} found, ${notFoundCount} not found`);

				// Add tracks to playlist
				await addTracksToTidalPlaylist(tidalApi, tidalPlaylistId, tidalTrackIds);

				// Delay between playlists
				await delay(TIDAL_API.PLAYLIST_DELAY);

				console.log(`Completed playlist: ${playlist.name}`);
			} catch (error) {
				console.error(`Failed to transfer playlist ${playlist.name}:`, error);
				await delay(TIDAL_API.ERROR_PLAYLIST_DELAY);
			}
		}

		console.log("Transfer process completed");

		// Clear selected playlists after successful transfer
		localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		alert("Transfer completed! Selected playlists have been cleared.");

		// Trigger a page refresh or state update to reflect the cleared selection
		window.location.reload();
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
