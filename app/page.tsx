
"use client";

import dynamic from "next/dynamic";

const GameCanvas = dynamic(
  () => import("@/components/GameCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="game-loading-page">
        Loading Cyber Ninja...
      </div>
    ),
  },
);

export default function Home() {
  return (
    <main className="app">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Cyber Ninja home">
          <span className="brand-mark">忍</span>
          <span>CYBER<span className="brand-accent">NINJA</span></span>
        </a>

        <div className="header-tag">NEON DISTRICT / 2089</div>
      </header>

      <section className="intro">
        <p className="eyebrow">MISSION 001 · ROOFTOP RUN</p>
        <h1>MOVE FAST. <span>STAY SHADOW.</span></h1>
        <p className="intro-copy">
          The city never sleeps. Neither does the hunt.
          Get across the rooftops and reach the extraction beacon.
        </p>
      </section>

      <GameCanvas />

      <section className="instructions">
        <div>
          <span className="instruction-icon">01</span>
          <div>
            <h2>RUN</h2>
            <p>Use A / D or the arrow keys.</p>
          </div>
        </div>

        <div>
          <span className="instruction-icon">02</span>
          <div>
            <h2>JUMP</h2>
            <p>Press Space, W or ↑. Double-jump across gaps.</p>
          </div>
        </div>

        <div>
          <span className="instruction-icon">03</span>
          <div>
            <h2>SURVIVE</h2>
            <p>Avoid falling. Press R to restart your run.</p>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        CYBER NINJA <span>·</span> BUILT WITH NEXT.JS + PHASER
      </footer>
    </main>
  );
}
