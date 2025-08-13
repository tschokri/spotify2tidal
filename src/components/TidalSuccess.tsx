import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { logout, credentialsProvider } from "@tidal-music/auth";

interface TidalUser {
	id: string;
	username: string;
	firstName?: string;
	lastName?: string;
	email?: string;
	countryCode: string;
}

const TidalSuccess = () => {
	const navigate = useNavigate();
	const [user, setUser] = useState<TidalUser | null>(null);
	const [isLoading, setIsLoading] = useState(true);
	const [isAuthenticated, setIsAuthenticated] = useState(false);

	useEffect(() => {
		const fetchUserData = async () => {
			try {
				// Check if we have valid credentials
				const credentials = await credentialsProvider.getCredentials();
				if (!credentials?.token) {
					console.log("❌ No Tidal credentials found, redirecting to home");
					navigate("/");
					return;
				}

				setIsAuthenticated(true);

				// Import the API client and fetch user data
				const { createAPIClient } = await import("@tidal-music/api");
				const api = createAPIClient(credentialsProvider);

				const response = await api.GET("/users/me");
				if (response.data) {
					setUser(response.data as TidalUser);
					console.log("✅ Tidal user data loaded successfully");
				}
			} catch (error) {
				console.error("❌ Failed to fetch Tidal user data:", error);
				navigate("/");
			} finally {
				setIsLoading(false);
			}
		};

		fetchUserData();
	}, [navigate]);

	const handleLogout = () => {
		logout();
		localStorage.removeItem("auth_in_progress");
		navigate("/");
	};

	if (isLoading) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>🔄 Loading Tidal User Data...</h1>
				<p>Please wait while we fetch your profile information.</p>
			</div>
		);
	}

	if (!isAuthenticated || !user) {
		return (
			<div style={{ padding: "2rem", textAlign: "center" }}>
				<h1>❌ Authentication Error</h1>
				<p>Unable to load Tidal user data. Redirecting...</p>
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
					onClick={handleLogout}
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
