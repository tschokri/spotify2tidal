interface SpotifyLoginProps {
	login: () => void;
}

const SpotifyLogin = ({ login }: SpotifyLoginProps) => {
	return (
		<div style={{ padding: "2rem", textAlign: "center" }}>
			<h1>Spotify to Tidal Transfer</h1>
			<p>Connect your Spotify account to view your playlists</p>
			<button onClick={login}>Login with Spotify</button>
		</div>
	);
};

export default SpotifyLogin;
