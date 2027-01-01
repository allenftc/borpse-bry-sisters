import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

// The open-world RPG is the game. The original arena brawler (solo, bots and online) lives on at #classic;
// room invite links (?room=ABCD) go straight there.
const Classic = lazy(() => import("./App"));
const Rpg = lazy(() => import("./rpg/RpgApp"));
const classic = location.hash.startsWith("#classic") || new URLSearchParams(location.search).has("room");
addEventListener("hashchange", () => location.reload());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={<div className="fixed inset-0 bg-[#14100c]" />}>{classic ? <Classic /> : <Rpg />}</Suspense>
  </StrictMode>
);
