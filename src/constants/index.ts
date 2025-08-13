// API Configuration
export const SPOTIFY_API = {
	TRACKS_LIMIT: 50, // Maximum tracks per request
	PAGINATION_DELAY: 100, // Delay between pagination requests (ms)
} as const;

export const TIDAL_API = {
	TRACKS_CHUNK_SIZE: 20, // Maximum tracks per batch add
	SEARCH_DELAY: 500, // Delay between track searches (ms)
	RETRY_DELAY: 5000, // Delay before retrying rate-limited requests (ms)
	ERROR_DELAY: 1000, // Delay after search errors (ms)
	CHUNK_DELAY: 1000, // Delay between track chunks (ms)
	PLAYLIST_DELAY: 2000, // Delay between playlists (ms)
	ERROR_PLAYLIST_DELAY: 3000, // Delay after playlist errors (ms)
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
