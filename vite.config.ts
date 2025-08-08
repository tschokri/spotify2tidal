import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
	plugins: [react()],
	server: {
		port: 3000,
		strictPort: true,
		host: true,
		allowedHosts: ["7d8855b709c7.ngrok-free.app", "88671453bdaf.ngrok-free.app", "4005a6dcd0d0.ngrok-free.app"],
	},
});
