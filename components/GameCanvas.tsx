
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Phaser from "phaser";

type TouchInput = {
  left: boolean;
  right: boolean;
  jump: boolean;
};

export default function GameCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const touchRef = useRef<TouchInput>({
    left: false,
    right: false,
    jump: false,
  });

  const [ready, setReady] = useState(false);

  const updateTouch = useCallback((next: Partial<TouchInput>) => {
    touchRef.current = { ...touchRef.current, ...next };
    gameRef.current?.events.emit("touch-input", touchRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let instance: Phaser.Game | null = null;

    async function initializeGame() {
      // These imports only execute in the browser.
      const [{ default: Phaser }, { default: GameScene }] =
        await Promise.all([
          import("phaser"),
          import("@/game/GameScene"),
        ]);

      if (cancelled || !containerRef.current) return;

      instance = new Phaser.Game({
        type: Phaser.AUTO,
        parent: containerRef.current,
        width: 960,
        height: 540,
        backgroundColor: "#080b20",
        pixelArt: true,
        antialias: false,
        roundPixels: true,
        render: {
          pixelArt: true,
          antialias: false,
          transparent: false,
        },
        physics: {
          default: "arcade",
          arcade: {
            gravity: { x: 0, y: 1100 },
            debug: false,
          },
        },
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH,
          width: 960,
          height: 540,
        },
        scene: [GameScene],
      });

      gameRef.current = instance;
      setReady(true);
    }

    void initializeGame();

    return () => {
      cancelled = true;
      setReady(false);

      if (instance) {
        instance.destroy(true);
      }

      if (gameRef.current === instance) {
        gameRef.current = null;
      }
    };
  }, []);

  const pressButton = (
    key: "left" | "right" | "jump",
    pressed: boolean,
  ) => {
    updateTouch({ [key]: pressed });
  };

  const controlButton = (
    label: string,
    key: "left" | "right" | "jump",
    className: string,
  ) => (
    <button
      type="button"
      className={`touch-button ${className}`}
      aria-label={label}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        pressButton(key, true);
      }}
      onPointerUp={() => pressButton(key, false)}
      onPointerCancel={() => pressButton(key, false)}
      onLostPointerCapture={() => pressButton(key, false)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {key === "left" ? "◀" : key === "right" ? "▶" : "↑"}
    </button>
  );

  return (
    <section className="game-shell" aria-label="Cyber Ninja game">
      <div className="game-screen">
        <div ref={containerRef} className="game-canvas" />

        {!ready && (
          <div className="game-loading">
            <span>INITIALIZING CYBER NINJA...</span>
          </div>
        )}

        <div className="touch-controls">
          <div className="movement-controls">
            {controlButton("Move left", "left", "move-button")}
            {controlButton("Move right", "right", "move-button")}
          </div>

          {controlButton("Jump", "jump", "jump-button")}
        </div>
      </div>

      <div className="game-footer">
        <span>WASD / ARROWS · SPACE TO JUMP · R TO RESTART</span>
        <span className="live-indicator">
          <span className="live-dot" />
          {ready ? "SYSTEM ONLINE" : "LOADING"}
        </span>
      </div>
    </section>
  );
}
