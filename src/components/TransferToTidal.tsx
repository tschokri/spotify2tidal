import { useState, useEffect } from "react";
import type { PlaylistedTrack, Track } from "@spotify/web-api-ts-sdk";
import { createAPIClient } from "@tidal-music/api";
import type {
	TransferToTidalProps,
	SpotifyPlaylist,
	TidalTrack,
	PlaylistProgress,
	TrackProgress,
	TidalAPIClient,
} from "../types";
import { SPOTIFY_API, TIDAL_API, STORAGE_KEYS } from "../constants";
import {
	Accordion,
	AccordionSummary,
	AccordionDetails,
	Typography,
	LinearProgress,
	Chip,
	Box,
	List,
	ListItem,
	ListItemText,
	CircularProgress,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useNavigate } from "react-router-dom";

const TransferToTidal = (props: TransferToTidalProps) => {
	const selectedPlaylistIds = JSON.parse(localStorage.getItem(STORAGE_KEYS.SELECTED_PLAYLISTS) || "[]") as string[];
	const [playlistsProgress, setPlaylistsProgress] = useState<PlaylistProgress[]>([]);
	const [isTransferring, setIsTransferring] = useState(false);
	const navigate = useNavigate();
	const [expandedAccordions, setExpandedAccordions] = useState<Set<string>>(new Set());
	const handleAccordionChange = (playlistId: string) => {
		setExpandedAccordions((prev) => {
			const newSet = new Set(prev);
			if (newSet.has(playlistId)) {
				newSet.delete(playlistId);
			} else {
				newSet.add(playlistId);
			}
			return newSet;
		});
	};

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

	const extractTrackInfo = (item: PlaylistedTrack): TrackProgress => {
		const track = item.track as Track;
		return {
			isrc: track.external_ids?.isrc || "",
			name: track.name || "Unknown Track",
			artists: track.artists?.map((artist) => artist.name).join(", ") || "Unknown Artist",
			status: "pending",
		};
	};

	const updatePlaylistProgress = (playlistId: string, updates: Partial<PlaylistProgress>) => {
		setPlaylistsProgress((prev) =>
			prev.map((playlist) => (playlist.id === playlistId ? { ...playlist, ...updates } : playlist))
		);
	};

	const updateTrackProgress = (playlistId: string, trackIndex: number, updates: Partial<TrackProgress>) => {
		setPlaylistsProgress((prev) =>
			prev.map((playlist) =>
				playlist.id === playlistId
					? {
							...playlist,
							tracks: playlist.tracks.map((track, index) =>
								index === trackIndex ? { ...track, ...updates } : track
							),
					  }
					: playlist
			)
		);
	};

	const fetchAllPlaylistTracks = async (playlistId: string): Promise<PlaylistedTrack[]> => {
		let allTracks: PlaylistedTrack[] = [];
		let offset = 0;

		while (true) {
			const tracksPage = await props.spotifySdk.playlists.getPlaylistItems(
				playlistId,
				TIDAL_API.COUNTRY_CODE,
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
		if (playlistsProgress.length === 0) {
			await initializePlaylistData();
		}

		const promises = playlistsProgress.map(async (progressPlaylist) => {
			const playlist = await props.spotifySdk.playlists.getPlaylist(progressPlaylist.id);

			const validTrackISRCs = progressPlaylist.tracks.map((track) => ({
				isrc: track.isrc,
			}));

			return {
				name: playlist.name,
				description: playlist.description || "",
				visibility: playlist.public ? ("PUBLIC" as const) : ("UNLISTED" as const),
				tracks: validTrackISRCs,
			} satisfies SpotifyPlaylist;
		});

		return await Promise.all(promises);
	};

	const searchTidalTrack = async (tidalApi: TidalAPIClient, isrc: string): Promise<string | null> => {
		try {
			console.log(`Searching for ISRC: ${isrc}`);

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

	const createTidalPlaylist = async (tidalApi: TidalAPIClient, playlist: SpotifyPlaylist): Promise<string | null> => {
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
		tidalApi: TidalAPIClient,
		playlistId: string,
		trackIds: TidalTrack[]
	): Promise<void> => {
		if (trackIds.length === 0) {
			console.warn(` No tracks to add to playlist`);
			return;
		}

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

				if (errorWithResponse.response?.status === 429) {
					console.log("Rate limited, waiting 5 seconds...");
					await delay(TIDAL_API.RETRY_DELAY);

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

			await delay(TIDAL_API.CHUNK_DELAY);
		}
	};

	const transferToTidal = async () => {
		console.log("Starting transfer process...");
		console.log("Selected playlist IDs:", selectedPlaylistIds);

		if (selectedPlaylistIds.length === 0) {
			alert("No playlists selected for transfer");
			return;
		}

		setIsTransferring(true);

		const spotifyPlaylists = await parseSpotifyPlaylists();
		console.log("Parsed playlists:", spotifyPlaylists);

		if (spotifyPlaylists.length === 0) {
			alert("No playlists to transfer");
			setIsTransferring(false);
			return;
		}

		const tidalApi = createAPIClient(props.credentialsProvider);

		for (let playlistIndex = 0; playlistIndex < spotifyPlaylists.length; playlistIndex++) {
			const playlist = spotifyPlaylists[playlistIndex];
			const playlistId = selectedPlaylistIds[playlistIndex];

			try {
				console.log(`Processing playlist: ${playlist.name}`);
				console.log(`Tracks to search: ${playlist.tracks.length}`);

				updatePlaylistProgress(playlistId, { status: "creating" });
				const tidalPlaylistId = await createTidalPlaylist(tidalApi, playlist);
				if (!tidalPlaylistId) {
					updatePlaylistProgress(playlistId, { status: "error" });
					continue;
				}

				updatePlaylistProgress(playlistId, {
					tidalPlaylistId,
					status: "searching",
				});

				// Search for tracks
				const tidalTrackIds: TidalTrack[] = [];
				let foundCount = 0;
				let notFoundCount = 0;

				for (let trackIndex = 0; trackIndex < playlist.tracks.length; trackIndex++) {
					const track = playlist.tracks[trackIndex];

					updatePlaylistProgress(playlistId, { currentTrackIndex: trackIndex });
					updateTrackProgress(playlistId, trackIndex, { status: "searching" });

					const foundTrackId = await searchTidalTrack(tidalApi, track.isrc);
					if (foundTrackId) {
						tidalTrackIds.push({ id: foundTrackId, type: "tracks" });
						foundCount++;
						updateTrackProgress(playlistId, trackIndex, {
							status: "found",
							tidalId: foundTrackId,
						});
					} else {
						notFoundCount++;
						updateTrackProgress(playlistId, trackIndex, { status: "not-found" });
					}

					await delay(TIDAL_API.SEARCH_DELAY);
				}

				console.log(`Track search complete: ${foundCount} found, ${notFoundCount} not found`);

				updatePlaylistProgress(playlistId, { status: "adding" });
				await addTracksToTidalPlaylist(tidalApi, tidalPlaylistId, tidalTrackIds);

				playlist.tracks.forEach((_, trackIndex) => {
					if (tidalTrackIds.some((tidalTrack) => tidalTrack.id)) {
						updateTrackProgress(playlistId, trackIndex, { status: "added" });
					}
				});

				await delay(TIDAL_API.PLAYLIST_DELAY);

				updatePlaylistProgress(playlistId, { status: "completed" });
				console.log(`Completed playlist: ${playlist.name}`);
			} catch (error) {
				console.error(`Failed to transfer playlist ${playlist.name}:`, error);
				updatePlaylistProgress(playlistId, { status: "error" });
				await delay(TIDAL_API.ERROR_PLAYLIST_DELAY);
			}
		}

		console.log("Transfer process completed");
		setIsTransferring(false);

		localStorage.removeItem(STORAGE_KEYS.SELECTED_PLAYLISTS);
		alert("Transfer completed! Selected playlists have been cleared.");

		props.navigate("/tidal-success");
	};
	const getPlaylistStatusText = (status: PlaylistProgress["status"]): string => {
		switch (status) {
			case "pending":
				return "Pending";
			case "fetching":
				return "Fetching tracks";
			case "creating":
				return "Creating playlist";
			case "searching":
				return "Searching tracks";
			case "adding":
				return "Adding tracks";
			case "completed":
				return "Completed";
			case "error":
				return "Error";
			default:
				return "Unknown";
		}
	};

	useEffect(() => {
		if (selectedPlaylistIds.length > 0) {
			initializePlaylistData();
			if (selectedPlaylistIds.length > 0) {
				setExpandedAccordions(new Set([selectedPlaylistIds[0]]));
			}
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [selectedPlaylistIds.length]);

	const initializePlaylistData = async () => {
		const initialProgress: PlaylistProgress[] = selectedPlaylistIds.map((id) => ({
			id,
			name: "Loading...",
			status: "pending" as const,
			tracks: [],
		}));
		setPlaylistsProgress(initialProgress);

		const promises = selectedPlaylistIds.map(async (id) => {
			try {
				const playlist = await props.spotifySdk.playlists.getPlaylist(id);
				updatePlaylistProgress(id, { name: playlist.name });

				const allTracks = await fetchAllPlaylistTracks(id);
				const validTracks = allTracks.filter(isValidTrack);
				const trackProgress: TrackProgress[] = validTracks.map(extractTrackInfo);

				updatePlaylistProgress(id, {
					tracks: trackProgress,
					status: "pending",
				});
			} catch (error) {
				console.error(`Failed to load playlist ${id}:`, error);
				updatePlaylistProgress(id, { name: "Error loading playlist", status: "error" });
			}
		});

		await Promise.all(promises);
	};

	return (
		<div style={{ width: "100vw", height: "100vh", display: "flex", flexDirection: "column" }}>
			{/* Header with back button */}
			<div
				style={{
					padding: "20px",
					borderBottom: "2px solid #383838",
					backgroundColor: "#1a1a1a",
					display: "flex",
					justifyContent: "space-between",
					alignItems: "center",
				}}
			>
				<button
					onClick={() => navigate("/playlist-selection")}
					style={{
						background: "#6c757d",
						color: "white",
						padding: "0.8rem 1.5rem",
						border: "none",
						borderRadius: "6px",
						cursor: "pointer",
						fontSize: "1rem",
						display: "flex",
						alignItems: "center",
						gap: "8px",
						margin: "0 10px 0 10px",
					}}
				>
					← Back to Playlist Selection
				</button>
				<h1 style={{ margin: 0, color: "white" }}>Transfer to Tidal</h1>
				<div
					style={{
						display: "flex",
						alignItems: "center",
						gap: "10px",
						color: "#28a745",
						fontSize: "0.9rem",
					}}
				>
					✅ Connected to Spotify & Tidal
				</div>
			</div>

			{/* Your existing transfer content */}
			<div style={{ flex: 1, overflow: "auto", backgroundColor: "#0f0f0f" }}>
				{selectedPlaylistIds.length > 0 ? (
					<div style={{ maxWidth: "800px", margin: "0 auto", padding: "0 1rem" }}>
						<Box
							sx={{
								mb: 3,
								display: "flex",
								justifyContent: "space-between",
								alignItems: "center",
								background: "#1e1e1e",
								padding: "1rem",
								borderRadius: "8px",
								border: "2px solid transparent",
							}}
						>
							<Typography variant="h6" sx={{ color: "white", fontWeight: 600 }}>
								Selected Playlists ({selectedPlaylistIds.length})
							</Typography>
							<Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
								{isTransferring && <CircularProgress size={24} sx={{ color: "#646cff" }} />}
								<button
									onClick={transferToTidal}
									disabled={isTransferring}
									style={{
										background: isTransferring ? "#333" : "#646cff",
										color: "white",
										padding: "0.8rem 1.5rem",
										border: "none",
										borderRadius: "8px",
										fontSize: "1rem",
										cursor: isTransferring ? "not-allowed" : "pointer",
										fontWeight: "600",
										transition: "all 0.2s ease",
										boxShadow: isTransferring ? "none" : "0 2px 8px rgba(100, 108, 255, 0.3)",
									}}
									onMouseOver={(e) => {
										if (!isTransferring) {
											e.currentTarget.style.background = "#747bff";
											e.currentTarget.style.transform = "translateY(-1px)";
										}
									}}
									onMouseOut={(e) => {
										if (!isTransferring) {
											e.currentTarget.style.background = "#646cff";
											e.currentTarget.style.transform = "translateY(0)";
										}
									}}
								>
									{isTransferring ? "Transferring..." : "Start Transfer to TIDAL"}
								</button>
							</Box>
						</Box>

						{playlistsProgress.length > 0 ? (
							<Box sx={{ mt: 2 }}>
								{playlistsProgress.map((playlist, index) => (
									<Accordion
										key={playlist.id}
										expanded={
											expandedAccordions.has(playlist.id) ||
											playlist.status === "searching" ||
											playlist.status === "adding"
										}
										onChange={() => handleAccordionChange(playlist.id)}
										sx={{
											mb: 2,
											background: "#1e1e1e",
											border: "2px solid transparent",
											borderRadius: "8px !important",
											boxShadow: "0 2px 8px rgba(0, 0, 0, 0.3)",
											transition: "all 0.2s ease",
											"&:hover": {
												transform: "translateY(-1px)",
												boxShadow: "0 4px 12px rgba(0, 0, 0, 0.4)",
												border:
													playlist.status === "completed"
														? "2px solid #4caf50"
														: playlist.status === "error"
														? "2px solid #f44336"
														: playlist.status === "searching" ||
														  playlist.status === "adding"
														? "2px solid #646cff"
														: "2px solid #333",
											},
											"&:before": {
												display: "none",
											},
										}}
									>
										<AccordionSummary
											expandIcon={<ExpandMoreIcon sx={{ color: "#646cff" }} />}
											aria-controls={`panel${index}-content`}
											id={`panel${index}-header`}
											sx={{
												background: "transparent",
												color: "white",
												"&:hover": {
													background: "rgba(100, 108, 255, 0.05)",
												},
											}}
										>
											<Box sx={{ display: "flex", alignItems: "center", gap: 2, width: "100%" }}>
												<Typography
													variant="h6"
													sx={{ flexGrow: 1, color: "white", fontWeight: 600 }}
												>
													{playlist.name}
												</Typography>
												<Chip
													label={getPlaylistStatusText(playlist.status)}
													sx={{
														backgroundColor:
															playlist.status === "completed"
																? "#4caf50"
																: playlist.status === "error"
																? "#f44336"
																: playlist.status === "searching" ||
																  playlist.status === "adding"
																? "#646cff"
																: "#333",
														color: "white",
														fontWeight: "500",
													}}
													size="small"
												/>
												{playlist.tracks.length > 0 && (
													<Typography
														variant="body2"
														sx={{ color: "#aaa", fontWeight: "500" }}
													>
														{
															playlist.tracks.filter(
																(t) => t.status === "found" || t.status === "added"
															).length
														}{" "}
														/ {playlist.tracks.length} found
													</Typography>
												)}
											</Box>
										</AccordionSummary>
										<AccordionDetails sx={{ background: "transparent", color: "white" }}>
											{playlist.tracks.length > 0 ? (
												<>
													{playlist.status === "searching" &&
														typeof playlist.currentTrackIndex === "number" && (
															<Box sx={{ mb: 2 }}>
																<Typography
																	variant="body2"
																	sx={{ color: "#aaa", mb: 1 }}
																	gutterBottom
																>
																	Processing track {playlist.currentTrackIndex + 1} of{" "}
																	{playlist.tracks.length}
																</Typography>
																<LinearProgress
																	variant="determinate"
																	value={
																		(playlist.currentTrackIndex /
																			playlist.tracks.length) *
																		100
																	}
																	sx={{
																		backgroundColor: "#333",
																		"& .MuiLinearProgress-bar": {
																			backgroundColor: "#646cff",
																		},
																		borderRadius: "4px",
																	}}
																/>
															</Box>
														)}
													<List dense sx={{ padding: 0 }}>
														{playlist.tracks.map((track, trackIndex) => (
															<ListItem
																key={trackIndex}
																sx={{
																	backgroundColor:
																		playlist.currentTrackIndex === trackIndex &&
																		playlist.status === "searching"
																			? "rgba(100, 108, 255, 0.15)"
																			: "transparent",
																	borderRadius: "6px",
																	mb: 0.5,
																	border:
																		playlist.currentTrackIndex === trackIndex &&
																		playlist.status === "searching"
																			? "1px solid rgba(100, 108, 255, 0.3)"
																			: "1px solid transparent",
																	transition: "all 0.2s ease",
																	"&:hover": {
																		backgroundColor: "rgba(255, 255, 255, 0.05)",
																	},
																}}
															>
																<ListItemText
																	primary={
																		<Typography
																			sx={{ color: "white", fontWeight: "500" }}
																		>
																			{track.name}
																		</Typography>
																	}
																	secondary={
																		<Typography sx={{ color: "#aaa" }}>
																			{track.artists}
																		</Typography>
																	}
																/>
																<Chip
																	label={
																		track.status === "pending"
																			? "Pending"
																			: track.status === "searching"
																			? "Searching..."
																			: track.status === "found"
																			? "Found"
																			: track.status === "not-found"
																			? "Not Found"
																			: track.status === "added"
																			? "Added"
																			: track.status
																	}
																	sx={{
																		backgroundColor:
																			track.status === "found" ||
																			track.status === "added"
																				? "#4caf50"
																				: track.status === "not-found"
																				? "#f44336"
																				: track.status === "searching"
																				? "#646cff"
																				: "#333",
																		color: "white",
																		fontWeight: "500",
																		fontSize: "0.7rem",
																	}}
																	size="small"
																/>
															</ListItem>
														))}
													</List>
												</>
											) : (
												<Typography sx={{ color: "#aaa", fontStyle: "italic" }}>
													{playlist.status === "fetching"
														? "Loading tracks..."
														: "No tracks available"}
												</Typography>
											)}
										</AccordionDetails>
									</Accordion>
								))}
							</Box>
						) : selectedPlaylistIds.length > 0 ? (
							<Box
								sx={{
									textAlign: "center",
									padding: "2rem",
									background: "#1e1e1e",
									borderRadius: "8px",
									border: "2px solid #333",
								}}
							>
								<CircularProgress sx={{ color: "#646cff", mb: 2 }} />
								<Typography sx={{ color: "#aaa" }}>Loading playlist information...</Typography>
							</Box>
						) : (
							<Typography sx={{ color: "#aaa", textAlign: "center", fontStyle: "italic" }}>
								Click "Start Transfer" to see progress...
							</Typography>
						)}
					</div>
				) : (
					<div
						style={{
							textAlign: "center",
							padding: "2rem",
							maxWidth: "800px",
							margin: "0 auto",
						}}
					>
						<Box
							sx={{
								background: "#1e1e1e",
								padding: "3rem 2rem",
								borderRadius: "8px",
								border: "2px solid #333",
							}}
						>
							<Typography variant="h6" sx={{ color: "white", mb: 2 }}>
								No playlists selected for transfer
							</Typography>
							<Typography sx={{ color: "#aaa" }}>
								Please go back and select playlists to transfer.
							</Typography>
						</Box>
					</div>
				)}
			</div>
		</div>
	);
};

export default TransferToTidal;
