
"use client";

import { useEffect, useRef } from "react";

export default function FightingGame() {
  const containerRef = useRef(null);

  useEffect(() => {
    let game;
    let cancelled = false;

    import("phaser").then(({ default: Phaser }) => {
      if (cancelled || !containerRef.current) return;

      class FightScene extends Phaser.Scene {
        constructor() {
          super("FightScene");
        }

        create() {
          this.W = 960;
          this.H = 540;
          this.floor = 435;
          this.keys = this.input.keyboard.addKeys(
            "A,D,W,J,K,LEFT,RIGHT,UP,SPACE,R"
          );

          this.player = this.makeFighter(240, false);
          this.enemy = this.makeFighter(720, true);
          this.player.health = 100;
          this.enemy.health = 100;
          this.player.facing = 1;
          this.enemy.facing = -1;

          this.bg = this.add.graphics();
          this.art = this.add.graphics();
          this.hud = this.add.graphics();

          this.title = this.add.text(480, 18, "NEON DOJO", {
            fontFamily: "monospace",
            fontSize: "22px",
            color: "#f8e7ff",
            fontStyle: "bold"
          }).setOrigin(0.5);

          this.status = this.add.text(480, 66, "FIGHT!", {
            fontFamily: "monospace",
            fontSize: "18px",
            color: "#ffd166",
            fontStyle: "bold"
          }).setOrigin(0.5);

          this.help = this.add.text(480, 505,
            "A / D MOVE     W or SPACE JUMP     J PUNCH     K KICK     R RESTART",
            {
              fontFamily: "monospace",
              fontSize: "12px",
              color: "#e5dff7",
              align: "center"
            }
          ).setOrigin(0.5);

          this.gameOver = false;
          this.drawBackground();
          this.drawFrame();
        }

        makeFighter(x, enemy) {
          return {
            x, y: this.floor, vy: 0,
            health: 100,
            enemy,
            facing: enemy ? -1 : 1,
            attack: "",
            attackTimer: 0,
            cooldown: 0,
            hasHit: false,
            flash: 0,
            walk: 0,
            block: false
          };
        }

        drawBackground() {
          const g = this.bg;
          g.clear();

          g.fillGradientStyle(0x11152f, 0x11152f,
                              0x392552, 0x392552, 1);
          g.fillRect(0, 0, this.W, this.H);

          // Moon and distant buildings
          g.fillStyle(0xd7c9ff, 0.9);
          g.fillCircle(780, 115, 43);

          g.fillStyle(0x202343, 1);
          for (let i = 0; i < 14; i++) {
            const x = i * 76;
            const h = 85 + ((i * 47) % 110);
            g.fillRect(x, this.floor - h, 60, h);
            g.fillStyle(0x6b63a4, 0.45);
            for (let j = 0; j < 3; j++) {
              g.fillRect(x + 12 + j * 15, this.floor - h + 15,
                         5, 9);
            }
            g.fillStyle(0x202343, 1);
          }

          // Dojo floor
          g.fillStyle(0x241d37, 1);
          g.fillRect(0, this.floor, this.W, 105);

          g.lineStyle(2, 0xa17aff, 0.55);
          for (let i = 0; i < 11; i++) {
            g.lineBetween(i * 100, this.floor, 480, 540);
          }
          for (let y = this.floor + 25; y < 540; y += 25) {
            g.lineBetween(0, y, this.W, y);
          }

          g.fillStyle(0xff4fd8, 0.8);
          g.fillRect(0, this.floor, this.W, 3);
        }

        attack(f, kind) {
          if (this.gameOver || f.health <= 0 ||
              f.cooldown > 0 || f.attackTimer > 0) return;

          f.attack = kind;
          f.attackTimer = kind === "kick" ? 0.34 : 0.24;
          f.cooldown = kind === "kick" ? 0.58 : 0.38;
          f.hasHit = false;
        }

        update(_time, delta) {
          const dt = Math.min(delta / 1000, 0.04);
          const p = this.player;
          const e = this.enemy;

          if (Phaser.Input.Keyboard.JustDown(this.keys.R)) {
            p.x = 240; p.y = this.floor; p.vy = 0;
            e.x = 720; e.y = this.floor; e.vy = 0;
            p.health = e.health = 100;
            p.attackTimer = e.attackTimer = 0;
            p.cooldown = e.cooldown = 0;
            p.flash = e.flash = 0;
            this.gameOver = false;
            this.status.setText("FIGHT!").setColor("#ffd166");
          }

          if (!this.gameOver) {
            // Player input
            let moving = false;
            if (this.keys.A.isDown || this.keys.LEFT.isDown) {
              p.x -= 255 * dt;
              moving = true;
            }
            if (this.keys.D.isDown || this.keys.RIGHT.isDown) {
              p.x += 255 * dt;
              moving = true;
            }

            if (moving) p.walk += dt * 12;

            if ((Phaser.Input.Keyboard.JustDown(this.keys.W) ||
                 Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) &&
                p.y >= this.floor) {
              p.vy = -480;
            }

            if (Phaser.Input.Keyboard.JustDown(this.keys.J)) {
              this.attack(p, "punch");
            }
            if (Phaser.Input.Keyboard.JustDown(this.keys.K)) {
              this.attack(p, "kick");
            }

            // Simple AI: approach, attack, occasionally retreat
            const distance = Math.abs(e.x - p.x);
            e.facing = p.x < e.x ? -1 : 1;
            if (distance > 95) {
              e.x += e.facing * 125 * dt;
              e.walk += dt * 7;
            } else if (e.cooldown <= 0 && e.attackTimer <= 0) {
              if (Math.random() < 0.025) {
                e.block = true;
              } else {
                this.attack(e, Math.random() < 0.65 ? "punch" : "kick");
              }
            }

            // Face each other
            p.facing = p.x < e.x ? 1 : -1;

            // Gravity and jump
            for (const f of [p, e]) {
              f.vy += 1250 * dt;
              f.y += f.vy * dt;
              if (f.y >= this.floor) {
                f.y = this.floor;
                f.vy = 0;
              }
              f.x = Phaser.Math.Clamp(f.x, 45, this.W - 45);
              f.cooldown = Math.max(0, f.cooldown - dt);
              f.attackTimer = Math.max(0, f.attackTimer - dt);
              f.flash = Math.max(0, f.flash - dt);
              if (f.attackTimer === 0) f.attack = "";
            }

            // Resolve hits once per attack
            for (const [attacker, target] of [[p, e], [e, p]]) {
              if (attacker.attackTimer > 0 && !attacker.hasHit) {
                const reach = attacker.attack === "kick" ? 105 : 82;
                const close = Math.abs(attacker.x - target.x) < reach;
                const aligned = Math.abs(attacker.y - target.y) < 85;
                const facing = Math.sign(target.x - attacker.x) ===
                               attacker.facing;

                if (close && aligned && facing) {
                  attacker.hasHit = true;
                  const damage = attacker.attack === "kick" ? 12 : 7;

                  if (target.block) {
                    target.health -= Math.ceil(damage * 0.25);
                  } else {
                    target.health -= damage;
                    target.flash = 0.15;
                    target.x += attacker.facing * 24;
                  }

                  target.health = Math.max(0, target.health);
                }
              }
            }

            if (e.health <= 0 || p.health <= 0) {
              this.gameOver = true;
              this.status.setText(
                p.health > 0 ? "YOU WIN!  PRESS R TO RETRY" :
                               "YOU LOSE!  PRESS R TO RETRY"
              ).setColor(p.health > 0 ? "#8cffc1" : "#ff7597");
            }
          }

          this.drawFrame();
        }

        drawFighter(g, f) {
          const x = f.x;
          const y = f.y;
          const dir = f.facing;
          const enemy = f.enemy;
          const main = enemy ? 0xff456f : 0x42e8ff;
          const dark = enemy ? 0x761c49 : 0x164c86;
          const skin = 0xffd3bb;
          const bob = f.y === this.floor ?
            Math.sin(f.walk) * 2 : 0;

          g.save();
          g.translateCanvas(x, y + bob);

          // Shadow
          g.fillStyle(0x050716, 0.4);
          g.fillEllipse(0, 0, 75, 15);

          // Legs
          g.fillStyle(dark, 1);
          g.fillRect(-19, -45, 15, 42);
          g.fillRect(5, -45, 15, 42);

          // Shoes
          g.fillStyle(0x17182c, 1);
          g.fillRoundedRect(-24, -9, 25, 10, 3);
          g.fillRoundedRect(3, -9, 25, 10, 3);

          // Torso and belt
          g.fillStyle(main, 1);
          g.fillRoundedRect(-23, -108, 46, 64, 9);
          g.fillStyle(dark, 1);
          g.fillRect(-23, -58, 46, 9);

          // Neck and face
          g.fillStyle(skin, 1);
          g.fillRect(-8, -119, 16, 17);
          g.fillRoundedRect(-18, -151, 36, 39, 10);

          // Hair
          g.fillStyle(enemy ? 0x241327 : 0x202b55, 1);
          g.fillTriangle(-20, -135, -25, -161, -5, -147);
          g.fillTriangle(-10, -145, 1, -170, 7, -145);
          g.fillTriangle(2, -145, 20, -160, 18, -133);

          // Eye and headband
          g.fillStyle(0xffffff, 1);
          g.fillRect(dir * 4, -138, 7, 3);
          g.fillStyle(0x16162b, 1);
          g.fillRect(dir * 7, -138, 3, 3);
          g.fillStyle(main, 1);
          g.fillRect(-19, -148, 38, 5);

          // Arms and attack pose
          g.fillStyle(skin, 1);
          if (f.attackTimer > 0 && f.attack === "punch") {
            g.fillRoundedRect(dir * 13, -105, dir * 43, 15, 6);
            g.fillStyle(main, 1);
            g.fillCircle(dir * 58, -97, 11);
          } else if (f.attackTimer > 0 && f.attack === "kick") {
            g.fillRoundedRect(dir * 10, -104, dir * 34, 13, 6);
            g.fillStyle(main, 1);
            g.fillRoundedRect(dir * 20, -49, dir * 47, 13, 6);
          } else {
            g.fillRoundedRect(-34, -103, 14, 42, 6);
            g.fillRoundedRect(20, -103, 14, 42, 6);
            g.fillStyle(main, 1);
            g.fillCircle(-27, -58, 10);
            g.fillCircle(27, -58, 10);
          }

          if (f.flash > 0) {
            g.lineStyle(3, 0xffffff, 0.95);
            g.strokeCircle(0, -112, 32);
          }

          g.restore();
        }

        drawFrame() {
          const g = this.art;
          g.clear();

          this.drawFighter(g, this.player);
          this.drawFighter(g, this.enemy);

          const h = this.hud;
          h.clear();

          // Health bar frames and fills
          h.fillStyle(0x0a0d1d, 0.9);
          h.fillRoundedRect(38, 48, 355, 24, 7);
          h.fillRoundedRect(567, 48, 355, 24, 7);

          h.fillStyle(0x42e8ff, 1);
          h.fillRoundedRect(42, 52, 347 * this.player.health / 100,
                            16, 4);

          const ew = 347 * this.enemy.health / 100;
          h.fillStyle(0xff456f, 1);
          h.fillRoundedRect(918 - ew, 52, ew, 16, 4);

          this.namePlayer?.destroy();
          this.nameEnemy?.destroy();
          this.namePlayer = this.add.text(42, 27, "KAI  •  PLAYER 1", {
            fontFamily: "monospace", fontSize: "12px", color: "#42e8ff"
          });
          this.nameEnemy = this.add.text(918, 27, "AKUMA  •  CPU", {
            fontFamily: "monospace", fontSize: "12px", color: "#ff456f"
          }).setOrigin(1, 0);
        }
      }

      game = new Phaser.Game({
        type: Phaser.AUTO,
        width: 960,
        height: 540,
        parent: containerRef.current,
        backgroundColor: "#11152f",
        render: { antialias: true },
        scale: {
          mode: Phaser.Scale.FIT,
          autoCenter: Phaser.Scale.CENTER_BOTH
        },
        scene: FightScene
      });
    });

    return () => {
      cancelled = true;
      game?.destroy(true);
    };
  }, []);

  return (
    <div className="game-shell">
      <div className="game-canvas" ref={containerRef} />
    </div>
  );
}
