// API Configuration
export const SPOTIFY_API = {
	TRACKS_LIMIT: 50,
	PAGINATION_DELAY: 100,
} as const;

export const TIDAL_API = {
	TRACKS_CHUNK_SIZE: 20,
	SEARCH_DELAY: 500,
	RETRY_DELAY: 5000,
	ERROR_DELAY: 1000,
	CHUNK_DELAY: 1000,
	PLAYLIST_DELAY: 2000,
	ERROR_PLAYLIST_DELAY: 3000,
	COUNTRY_CODE: "DE",
} as const;

// Storage Keys
export const STORAGE_KEYS = {
	SELECTED_PLAYLISTS: "selectedPlaylists",
} as const;

// App States
export const APP_STATES = {
	SPOTIFY_AUTH: "spotify-auth",
	PLAYLIST_SELECTION: "playlist-selection",
	TIDAL_AUTH: "tidal-auth",
	TRANSFER: "transfer",
} as const;
