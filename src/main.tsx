import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";
import TidalCallback from "./components/TidalCallback.tsx";
import TidalSuccess from "./components/TidalSuccess.tsx";

createRoot(document.getElementById("root")!).render(
	<BrowserRouter>
		<Routes>
			<Route path="/" element={<App />} />
			<Route path="/tidal-callback" element={<TidalCallback />} />
			<Route path="/tidal-success" element={<TidalSuccess />} />
		</Routes>
	</BrowserRouter>
);
