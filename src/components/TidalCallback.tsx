import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { init, finalizeLogin } from "@tidal-music/auth";

const TidalCallback = () => {
	const navigate = useNavigate();

	useEffect(() => {
		const handleTidalCallback = async () => {
			try {
				console.log("Processing Tidal OAuth callback...");

				await init({
					clientId: import.meta.env.VITE_TIDAL_CLIENT_ID,
					credentialsStorageKey: "tidalAuthorizationCode",
				});

				await finalizeLogin(window.location.search);

				console.log("Tidal authentication successful");

				localStorage.removeItem("auth_in_progress");

				navigate("/", { replace: true });
			} catch (error) {
				console.error("Tidal authentication failed:", error);
				navigate("/?error=tidal_auth_failed", { replace: true });
			}
		};

		handleTidalCallback();
	}, [navigate]);

	return (
		<div style={{ padding: "2rem", textAlign: "center" }}>
			<h2>Connecting to Tidal...</h2>
			<p>Please wait while we complete your Tidal authentication.</p>
			<div
				style={{
					margin: "2rem auto",
					width: "50px",
					height: "50px",
					border: "3px solid #f3f3f3",
					borderTop: "3px solid #3498db",
					borderRadius: "50%",
					animation: "spin 2s linear infinite",
				}}
			></div>
			<style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
		</div>
	);
};

export default TidalCallback;
