
"use client";

import dynamic from "next/dynamic";

const FightingGame = dynamic(
  () => import("@/components/FightingGame"),
  {
    ssr: false,
    loading: () => <p className="loading">Entering the arena...</p>
  }
);

export default function Home() {
  return (
    <main className="page">
      <header className="site-header">
        <div className="brand">⚡ ANIME<span>FIGHTER</span></div>
        <div className="version">BROWSER PROTOTYPE · V1.0</div>
      </header>

      <section className="intro">
        <p className="eyebrow">THE DOJO IS CALLING</p>
        <h1>FIGHT YOUR <span>DESTINY.</span></h1>
        <p className="subtitle">
          One warrior. One rival. No mercy.
        </p>
      </section>

      <section className="arena">
        <div className="arena-top">
          <span>RANKED ARENA / 001</span>
          <span className="live"><i /> MATCH READY</span>
        </div>

        <FightingGame />

        <div className="arena-bottom">
          <span>PLAYER 1: KAI</span>
          <span>CPU: AKUMA</span>
        </div>
      </section>

      <section className="controls">
        <h2>MASTER YOUR MOVES</h2>
        <div className="control-grid">
          <div><kbd>A</kbd><kbd>D</kbd><span>MOVE</span></div>
          <div><kbd>W</kbd><span>JUMP</span></div>
          <div><kbd>J</kbd><span>PUNCH</span></div>
          <div><kbd>K</kbd><span>KICK</span></div>
          <div><kbd>R</kbd><span>RESTART</span></div>
        </div>
      </section>

      <footer>BUILT FOR THE NEXT GENERATION OF FIGHTERS.</footer>
    </main>
  );
}
