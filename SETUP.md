# Spotify to Tidal Transfer App

## Setup Instructions

### 1. Spotify Setup

Your Spotify app is already configured with:

-   Client ID: `8ddc26aa436b466daf217a0a78679843`
-   Redirect URI: `http://127.0.0.1:3000`

### 2. Tidal Setup (REQUIRED)

You need to register a Tidal application to get a valid client ID:

1. **Go to Tidal Developer Portal**: https://developer.tidal.com/
2. **Create an Account**: Sign up or log in with your Tidal account
3. **Create a New Application**:

    - Application Name: "Spotify to Tidal Transfer"
    - Description: "Transfer playlists from Spotify to Tidal"
    - Redirect URI: `http://127.0.0.1:3000`
    - Scopes: Request `r_usr` (read user data) and `w_usr` (write user data)

4. **Copy your Client ID** and update the `.env` file:
    ```
    VITE_TIDAL_CLIENT_ID=your_actual_tidal_client_id_here
    ```

### Current Configuration

The current Tidal client ID (`aW7BFyoMMtSh4u8x`) appears to be a placeholder or invalid ID, which is why you're getting the 400 Bad Request error.

### Environment Variables

Make sure your `.env` file contains:

```
VITE_SPOTIFY_CLIENT_ID=8ddc26aa436b466daf217a0a78679843
VITE_REDIRECT_TARGET=http://127.0.0.1:3000
VITE_TIDAL_CLIENT_ID=your_actual_tidal_client_id_here
```

### Running the App

```bash
npm run dev
```

The app will be available at `http://localhost:3000`
