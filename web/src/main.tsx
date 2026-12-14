import "@fontsource-variable/schibsted-grotesk";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles/base.css";
import "./styles/ask.css";
import "./styles/answers.css";
import "./styles/lower.css";

createRoot(document.getElementById("root")!).render(<App />);
