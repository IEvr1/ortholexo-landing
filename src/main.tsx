import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { BrowserRouter } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import { captureAttribution } from "./lib/marketing/attribution";
import { analyticsBeforeSend } from "./lib/marketing/analytics-before-send";
import "./styles/landing.css";

captureAttribution();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App />
        <Analytics beforeSend={analyticsBeforeSend} />
      </BrowserRouter>
    </HelmetProvider>
  </StrictMode>,
);
