"use client";

import { useEffect, useRef, useState } from "react";

type PlaybackState = "loading" | "ready" | "error";
type MoviElement = HTMLElement & { pause?: () => void };

export function MoviViewer({ src, title }: { src: string; title: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("loading");
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let disposed = false;
    let player: MoviElement | null = null;
    const container = containerRef.current;

    const onReady = () => {
      if (!disposed) setPlaybackState("ready");
    };
    const onError = () => {
      if (!disposed) setPlaybackState("error");
    };
    const onStateChange = (event: Event) => {
      if (!disposed && event instanceof CustomEvent && event.detail === "error") {
        setPlaybackState("error");
      }
    };

    async function mount() {
      setPlaybackState("loading");
      try {
        await import("movi-player/element/slim");
        if (disposed || !container) return;

        player = document.createElement("movi-player") as MoviElement;
        player.setAttribute("title", title.slice(0, 200));
        player.setAttribute("renderer", "canvas");
        player.setAttribute(
          "wasmurl",
          new URL("/movi-player/movi.wasm", window.location.origin).toString(),
        );
        player.setAttribute("controls", "");
        player.setAttribute("playsinline", "");
        // Movi's tested small-buffer mode. Original quality is not transcoded;
        // whether a source plays still depends on browser/device compatibility.
        player.setAttribute("buffersize", "32");
        player.style.display = "block";
        player.style.width = "100%";
        player.style.height = "100%";

        player.addEventListener("loadeddata", onReady);
        player.addEventListener("canplay", onReady);
        player.addEventListener("playing", onReady);
        player.addEventListener("error", onError);
        player.addEventListener("statechange", onStateChange);
        player.setAttribute(
          "src",
          new URL(src, window.location.origin).toString(),
        );

        container.replaceChildren(player);
      } catch {
        if (!disposed) setPlaybackState("error");
      }
    }

    void mount();

    return () => {
      disposed = true;
      if (player) {
        player.pause?.();
        player.removeEventListener("loadeddata", onReady);
        player.removeEventListener("canplay", onReady);
        player.removeEventListener("playing", onReady);
        player.removeEventListener("error", onError);
        player.removeEventListener("statechange", onStateChange);
        player.remove();
      }
      container?.replaceChildren();
    };
  }, [src, title, retryKey]);

  return (
    <div style={{ minWidth: 0, width: "100%" }}>
      <div
        ref={containerRef}
        aria-label={`Video player for ${title}`}
        style={{
          width: "100%",
          height: "min(75dvh, 720px)",
          minHeight: "240px",
          overflow: "hidden",
          borderRadius: "16px",
          background: "#000",
        }}
      />
      <div aria-live="polite" role="status" style={{ minHeight: "1.75rem", marginTop: "0.75rem" }}>
        {playbackState === "loading" ? "Loading video…" : null}
        {playbackState === "ready" ? "Ready to play" : null}
      </div>
      {playbackState === "error" ? (
        <div role="alert" style={{ marginTop: "0.75rem" }}>
          <p>
            This video could not be played. Check that the source is reachable
            and that this browser supports its video/audio codec and container.
          </p>
          <button type="button" onClick={() => setRetryKey((value) => value + 1)}>
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}
