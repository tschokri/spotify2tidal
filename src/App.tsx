import { useSpotify } from "./hooks/useSpotify";
import { Scopes } from "@spotify/web-api-ts-sdk";

const App = () => {
	const { sdk, isAuthenticated, login } = useSpotify(
		import.meta.env.VITE_SPOTIFY_CLIENT_ID,
		import.meta.env.VITE_REDIRECT_TARGET,
		Scopes.userDetails
	);

	if (!isAuthenticated) {
		return (
			<div>
				<h1>Spotify Login</h1>
				<button onClick={login}>Login with Spotify</button>
			</div>
		);
	}

	if (!sdk) return <div>Initializing...</div>;

	return <div>Authenticated with Spotify</div>;
};

export default App;
