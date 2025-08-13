import type { SpotifyApi } from "@spotify/web-api-ts-sdk";
import type { credentialsProvider } from "@tidal-music/auth";
import type { NavigateFunction } from "react-router-dom";
import type { SimplifiedPlaylist } from "@spotify/web-api-ts-sdk";
import { APP_STATES } from "../constants";
import type { createAPIClient } from "@tidal-music/api";

// App State Types
export type AppState = (typeof APP_STATES)[keyof typeof APP_STATES];

// Transfer Component Types
export interface TransferToTidalProps {
	credentialsProvider: typeof credentialsProvider;
	spotifySdk: SpotifyApi;
	navigate: NavigateFunction;
}

export interface TrackISRC {
	isrc: string;
	id?: string;
}

export interface SpotifyPlaylist {
	name: string;
	description: string;
	visibility: "PUBLIC" | "UNLISTED";
	tracks: TrackISRC[];
}

export interface TidalTrack {
	id: string;
	type: "tracks";
}

// Playlist Selection Component Types
export interface SpotifyPlaylistSelectionProps {
	playlists: SimplifiedPlaylist[];
	selectedPlaylists: Set<string>;
	tidalAuthenticated: boolean;
	handleTransferClick: () => void;
	navigate: NavigateFunction;
	togglePlaylistSelection: (playlistId: string) => void;
	clearAllSelections: () => void;
}

// Transfer Statistics
export interface TransferStats {
	foundCount: number;
	notFoundCount: number;
	totalTracks: number;
	playlistName: string;
}

export type TidalAPIClient = ReturnType<typeof createAPIClient>;

export interface TrackProgress {
	isrc: string;
	name: string;
	artists: string;
	status: "pending" | "searching" | "found" | "not-found" | "added";
	tidalId?: string;
}

export interface PlaylistProgress {
	id: string;
	name: string;
	status: "pending" | "fetching" | "creating" | "searching" | "adding" | "completed" | "error";
	tracks: TrackProgress[];
	currentTrackIndex?: number;
	tidalPlaylistId?: string;
}
