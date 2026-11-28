import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { loadShared } from "./components/shareState";

import { registerSW } from "virtual:pwa-register";

registerSW();

// NOTE: a shared link / imported code is decoded (async) before App reads it
loadShared().finally(() => {
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
});
