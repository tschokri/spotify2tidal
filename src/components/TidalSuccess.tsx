import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTidal } from "../hooks/useTidal";

const TidalSuccess = () => {
	const navigate = useNavigate();
	const { isAuthenticated, user, logout } = useTidal(
		import.meta.env.VITE_TIDAL_CLIENT_ID,
		import.meta.env.VITE_TIDAL_REDIRECT_TARGET,
		["user.read", "playlists.write"]
	);

	useEffect(() => {
		// If not authenticated, redirect back to home
		if (!isAuthenticated) {
			navigate("/");
		}
	}, [isAuthenticated, navigate]);

	if (!isAuthenticated || !user) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>🔄 Loading Tidal User Data...</h1>
				<p>Please wait while we fetch your profile information.</p>
			</div>
		);
	}

	const displayName = user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.username;

	return (
		<div style={{ padding: "2rem", textAlign: "center", maxWidth: "600px", margin: "0 auto" }}>
			<h1>🎵 Tidal Authentication Successful!</h1>

			<div
				style={{
					margin: "2rem 0",
					padding: "2rem",
					background: "#f8f9fa",
					borderRadius: "12px",
					boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
				}}
			>
				<h2>Welcome, {displayName}!</h2>

				<div style={{ textAlign: "left", margin: "1rem 0" }}>
					<p>
						<strong>Username:</strong> {user.username}
					</p>
					{user.firstName && (
						<p>
							<strong>First Name:</strong> {user.firstName}
						</p>
					)}
					{user.lastName && (
						<p>
							<strong>Last Name:</strong> {user.lastName}
						</p>
					)}
					{user.email && (
						<p>
							<strong>Email:</strong> {user.email}
						</p>
					)}
					<p>
						<strong>Country:</strong> {user.countryCode}
					</p>
					<p>
						<strong>User ID:</strong> {user.id}
					</p>
				</div>
			</div>

			<div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
				<button
					onClick={() => navigate("/")}
					style={{
						background: "#007bff",
						color: "white",
						padding: "0.8rem 1.5rem",
						border: "none",
						borderRadius: "6px",
						cursor: "pointer",
						fontSize: "1rem",
					}}
				>
					← Back to Playlists
				</button>

				<button
					onClick={() => {
						logout();
						navigate("/");
					}}
					style={{
						background: "#dc3545",
						color: "white",
						padding: "0.8rem 1.5rem",
						border: "none",
						borderRadius: "6px",
						cursor: "pointer",
						fontSize: "1rem",
					}}
				>
					Logout from Tidal
				</button>
			</div>

			<div style={{ marginTop: "2rem", padding: "1rem", background: "#e8f5e8", borderRadius: "8px" }}>
				<p style={{ margin: 0, color: "#155724" }}>
					✅ Your Tidal account is now connected! You can proceed with playlist transfers.
				</p>
			</div>
		</div>
	);
};

export default TidalSuccess;
