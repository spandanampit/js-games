
import Phaser from "phaser";

type TouchInput = {
  left: boolean;
  right: boolean;
  jump: boolean;
};

export default class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    a: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    w: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
  };

  private touch: TouchInput = {
    left: false,
    right: false,
    jump: false,
  };

  private jumpQueued = false;
  private facing: "left" | "right" = "right";
  private statusText!: Phaser.GameObjects.Text;
  private lastGrounded = false;
  private jumpCount = 0;
  private readonly maxJumps = 2;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private goal!: Phaser.Physics.Arcade.Sprite;
  private goalMarker!: Phaser.GameObjects.Rectangle;
  private level = 1;
  private readonly segmentWidth = 3600;
  private nextSegment = 3600;
  private levelLabel!: Phaser.GameObjects.Text;
  private deathLabel!: Phaser.GameObjects.Text;
  private isDead = false;
  private nextFireSpawn = 0;
  private horizontalSpeedMultiplier = 1;
  private nextSpeedIncrease = 15_000;

  constructor() {
    super("GameScene");
  }

  preload() {
    this.load.spritesheet("fire", "/assets/others/fire.png", { frameWidth: 123, frameHeight: 208 });
    this.load.spritesheet("hero-idle", "/assets/characters/skeleton-idle.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("hero-walk", "/assets/characters/skeleton-walk.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("hero-attack1", "/assets/characters/skeleton-attack1.png", { frameWidth: 64, frameHeight: 96 });
    this.load.spritesheet("hero-attack2", "/assets/characters/skeleton-attack2.png", { frameWidth: 64, frameHeight: 96 });
    this.load.spritesheet("hero-defend", "/assets/characters/skeleton-def.png", { frameWidth: 64, frameHeight: 64 });
    this.load.spritesheet("hero-death", "/assets/characters/skeleton-deth.png", { frameWidth: 64, frameHeight: 64 });
  }

  create() {
    this.createAnimations();
    this.createBackground();
    this.createPlayer();
    this.createLevel();
    this.createHud();
    this.setupCamera();
    this.setupInput();

    this.game.events.on("touch-input", this.handleTouchInput, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off("touch-input", this.handleTouchInput, this);
    });
  }

  private createAnimations() {
    this.anims.create({ key: "falling-fire", frames: this.anims.generateFrameNumbers("fire", { start: 0, end: 11 }), frameRate: 12, repeat: -1 });
    this.anims.create({ key: "hero-idle", frames: this.anims.generateFrameNumbers("hero-idle", { start: 0, end: 2 }), frameRate: 5, repeat: -1 });
    this.anims.create({ key: "hero-walk", frames: this.anims.generateFrameNumbers("hero-walk", { start: 0, end: 7 }), frameRate: 10, repeat: -1 });
    this.anims.create({ key: "hero-attack", frames: this.anims.generateFrameNumbers("hero-attack1", { start: 0, end: 7 }), frameRate: 12, repeat: 0 });
    this.anims.create({ key: "hero-defend", frames: this.anims.generateFrameNumbers("hero-defend", { start: 0, end: 7 }), frameRate: 10, repeat: 0 });
    this.anims.create({ key: "hero-death", frames: this.anims.generateFrameNumbers("hero-death", { start: 0, end: 6 }), frameRate: 7, repeat: 0 });
  }

  private createBackground() {
    const { height } = this.scale;

    // A background that fills the complete level.
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x080b20, 0x080b20, 0x25103f, 0x25103f, 1);
    bg.fillRect(0, 0, 3600, height);
    bg.setScrollFactor(0.15);
    bg.setDepth(-10);

    // Distant skyline.
    const skyline = this.add.graphics();
    skyline.fillStyle(0x111633, 1);

    for (let x = 0; x < 3900; x += 90) {
      const buildingHeight = 100 + ((x * 17) % 180);
      skyline.fillRect(x, height - buildingHeight, 65, buildingHeight);

      skyline.fillStyle(0x06f5e9, 0.55);
      for (let y = height - buildingHeight + 15; y < height - 20; y += 24) {
        skyline.fillRect(x + 12, y, 5, 8);
        skyline.fillRect(x + 30, y, 5, 8);
      }
      skyline.fillStyle(0x111633, 1);
    }

    skyline.setScrollFactor(0.35);
    skyline.setDepth(-5);

    // Neon horizontal light strips.
    const neon = this.add.graphics();
    neon.lineStyle(2, 0x7c3aed, 0.6);
    for (let x = 0; x < 3900; x += 240) {
      neon.lineBetween(x, height - 110, x + 120, height - 110);
    }
    neon.setScrollFactor(0.45);
    neon.setDepth(-4);

  }

  private createLevel() {
    const worldHeight = 700;

    this.physics.world.setBounds(0, 0, this.segmentWidth, worldHeight);
    this.platforms = this.physics.add.staticGroup();

    const addPlatform = (
      x: number,
      y: number,
      width: number,
      height = 24,
      movesVertically = false,
      movesHorizontally = false,
    ) => {
      const platform = this.add.rectangle(
        x,
        y,
        width,
        height,
        0x17253e,
      );

      const edge = this.add.rectangle(
        x,
        y - height / 2,
        width,
        4,
        0x06f5e9,
      ).setDepth(1);

      this.platforms.add(platform);
      if (movesVertically || movesHorizontally) {
        const movingBody = platform.body as Phaser.Physics.Arcade.StaticBody;

        this.tweens.add({
          targets: [platform, edge],
          x: movesHorizontally ? x + Phaser.Math.Between(80, 150) : x,
          y: movesVertically ? y - Phaser.Math.Between(90, 140) : y,
          duration: Phaser.Math.Between(1300, 2100),
          yoyo: true,
          repeat: -1,
          delay: Phaser.Math.Between(0, 1200),
          ease: "Sine.InOut",
          onUpdate: () => movingBody.updateFromGameObject(),
        });
      }
      return platform;
    };

    this.physics.add.collider(this.player, this.platforms);
    this.addLevelSegment(0, addPlatform);
  }

  private addLevelSegment(start: number, addPlatform: (x: number, y: number, width: number, height?: number, movesVertically?: boolean, movesHorizontally?: boolean) => Phaser.GameObjects.Rectangle) {
    // Difficulty rises through narrower safe ground, wider gaps, and more demanding rooftops.
    const difficulty = Math.min(this.level - 1, 12);
    const gap = 90 + difficulty * 8;
    const groundWidth = Math.max(300, 600 - difficulty * 18);
    const groundY = 560;
    let x = start + 300;
    const end = start + this.segmentWidth;

    while (x < end - 200) {
      const width = Math.min(groundWidth, end - x - 100);
      addPlatform(x + width / 2 - 300, groundY, width, 36);
      x += width + gap;
    }
    addPlatform(end - 200, groundY, 400, 36);

    const roofCount = 7 + Math.min(difficulty, 6);
    const spacing = (this.segmentWidth - 700) / roofCount;
    for (let i = 0; i < roofCount; i++) {
      const roofX = start + 620 + i * spacing;
      const width = Math.max(95, 170 - difficulty * 5 + (i % 2) * 18);
      const height = 400 - ((i * 67 + difficulty * 23) % 105);
      addPlatform(roofX, height, width, 22, i % 2 === 1, i % 3 === 0);
    }

    const goal = this.physics.add.sprite(end - 90, 555, "hero-idle").setVisible(false);
    goal.body.setAllowGravity(false);
    goal.body.setSize(80, 140);
    this.physics.add.overlap(this.player, goal, () => this.advanceLevel());
    this.goalMarker = this.add.rectangle(end - 90, 555, 24, 90, 0xf472ff, 0.85).setDepth(-1);
    this.tweens.add({ targets: this.goalMarker, alpha: 0.3, duration: 650, yoyo: true, repeat: -1 });
    this.goal = goal;
    this.nextSegment = end;
  }

  private advanceLevel() {
    if (!this.goal?.active || this.player.x < this.nextSegment - 180) return;
    this.goal.destroy();
    this.goalMarker.destroy();
    this.level++;
    const start = this.nextSegment;
    this.addLevelSegment(start, (x, y, width, height = 24, movesVertically = false, movesHorizontally = false) => {
      const platform = this.add.rectangle(x, y, width, height, 0x17253e);
      const edge = this.add.rectangle(x, y - height / 2, width, 4, 0x06f5e9).setDepth(1);
      this.platforms.add(platform);
      if (movesVertically || movesHorizontally) {
        const movingBody = platform.body as Phaser.Physics.Arcade.StaticBody;
        this.tweens.add({
          targets: [platform, edge],
          x: movesHorizontally ? x + Phaser.Math.Between(80, 150) : x,
          y: movesVertically ? y - Phaser.Math.Between(90, 140) : y,
          duration: Phaser.Math.Between(1300, 2100),
          yoyo: true,
          repeat: -1,
          delay: Phaser.Math.Between(0, 1200),
          ease: "Sine.InOut",
          onUpdate: () => movingBody.updateFromGameObject(),
        });
      }
      return platform;
    });
    this.physics.world.setBounds(0, 0, start + this.segmentWidth, 700);
    this.cameras.main.setBounds(0, 0, start + this.segmentWidth, 900);
    this.levelLabel.setText(`ROOFTOP RUN  //  SECTOR ${String(this.level).padStart(2, "0")}`);
    this.drawSegmentBackdrop(start);
    this.cameras.main.flash(180, 124, 58, 237);
  }

  private drawSegmentBackdrop(start: number) {
    const height = this.scale.height;
    const skyline = this.add.graphics().setScrollFactor(0.35).setDepth(-5);
    skyline.fillStyle(0x111633, 1);
    for (let x = start; x < start + this.segmentWidth; x += 90) {
      const buildingHeight = 100 + ((x * 17) % 180);
      skyline.fillRect(x, height - buildingHeight, 65, buildingHeight);
      skyline.fillStyle(0x06f5e9, 0.55);
      for (let y = height - buildingHeight + 15; y < height - 20; y += 24) {
        skyline.fillRect(x + 12, y, 5, 8);
        skyline.fillRect(x + 30, y, 5, 8);
      }
      skyline.fillStyle(0x111633, 1);
    }
    const neon = this.add.graphics().setScrollFactor(0.45).setDepth(-4);
    neon.lineStyle(2, 0x7c3aed, 0.6);
    for (let x = start; x < start + this.segmentWidth; x += 240) {
      neon.lineBetween(x, height - 110, x + 120, height - 110);
    }
  }

  private createPlayer() {
    this.player = this.physics.add.sprite(100, 430, "hero-idle");

    this.player.setDepth(5);
    this.player.setCollideWorldBounds(true);
    this.player.setBounce(0);
    this.player.setMaxVelocity(300, 850);
    this.player.setDragX(1500);

    // Keep the player crisp rather than blurry.
    this.player.setScale(1.5);
    this.player.setSize(28, 40).setOffset(18, 20);
    this.player.play("hero-idle");
  }

  private createHud() {
    this.add.rectangle(180, 42, 340, 64, 0x080b20, 0.85)
      .setScrollFactor(0)
      .setDepth(20);

    this.add.text(18, 16, "VAG HADDI VAG", {
      fontFamily: "monospace",
      fontSize: "18px",
      color: "#06f5e9",
      fontStyle: "bold",
    }).setScrollFactor(0).setDepth(21);

    this.levelLabel = this.add.text(18, 43, "ROOFTOP RUN  //  SECTOR 01", {
      fontFamily: "monospace",
      fontSize: "10px",
      color: "#c4b5fd",
    }).setScrollFactor(0).setDepth(21);

    this.statusText = this.add.text(0, 0, "", {
      fontFamily: "monospace",
      fontSize: "12px",
      color: "#ffffff",
      backgroundColor: "#111633",
      padding: { x: 8, y: 6 },
    }).setScrollFactor(0).setDepth(21);

    this.statusText.setPosition(
      this.scale.width - 180,
      20,
    );

    this.deathLabel = this.add.text(this.scale.width / 2, this.scale.height / 2, "YOU FUCKED  //  PRESS R TO RESTART", {
      fontFamily: "monospace",
      fontSize: "18px",
      color: "#ffffff",
      backgroundColor: "#111633",
      padding: { x: 14, y: 10 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(30).setVisible(false);

    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.statusText.setPosition(size.width - 180, 20);
      this.deathLabel.setPosition(size.width / 2, size.height / 2);
    });
  }

  private setupCamera() {
    this.cameras.main.setBounds(0, 0, this.segmentWidth, 900);
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 110);
  }

  private setupInput() {
    if (!this.input.keyboard) {
      throw new Error("Keyboard input is unavailable.");
    }

    this.cursors = this.input.keyboard.createCursorKeys();

    this.keys = {
      a: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      d: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      w: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      space: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
    };

    this.input.keyboard.on("keydown", (event: KeyboardEvent) => {
      if (
        event.code === "Space" ||
        event.code === "ArrowUp" ||
        event.code === "KeyW"
      ) {
        this.jumpQueued = true;
      }

      if (event.code === "KeyR") {
        if (this.isDead) this.restartPlayer();
      }
    });
  }

  private handleTouchInput(input: TouchInput) {
    this.touch = input;

    if (input.jump) {
      this.jumpQueued = true;
    }
  }

  update() {
    if (!this.player?.active || this.isDead) return;

    this.spawnFallingFire();
    if (this.time.now >= this.nextSpeedIncrease) {
      this.horizontalSpeedMultiplier = Math.min(2.5, this.horizontalSpeedMultiplier * 1.2);
      this.nextSpeedIncrease += 15_000;
      this.player.setMaxVelocity(300 * this.horizontalSpeedMultiplier, 850);
    }

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;
    const fallLimit = Math.max(200, this.scale.height + 100);

    // Handle death before choosing the normal movement texture/animation. Once
    // dead, keep the sprite on the death animation until it finishes.
    if (this.player.y > fallLimit) {
    console.log('the hero is dead')
      this.killPlayer();
      return;
    }

    if (onGround && !this.lastGrounded) {
      this.jumpCount = 0;
    }

    this.lastGrounded = onGround;

    const left =
      this.cursors.left.isDown ||
      this.keys.a.isDown ||
      this.touch.left;

    const right =
      this.cursors.right.isDown ||
      this.keys.d.isDown ||
      this.touch.right;

    if (left && !right) {
      this.player.setAccelerationX(-1200 * this.horizontalSpeedMultiplier);
      this.facing = "left";
    } else if (right && !left) {
      this.player.setAccelerationX(1200 * this.horizontalSpeedMultiplier);
      this.facing = "right";
    } else {
      this.player.setAccelerationX(0);
    }

    if (this.jumpQueued) {
      if (onGround) {
        this.jumpCount = 0;
      }

      if (this.jumpCount < this.maxJumps) {
        this.player.setVelocityY(-430);
        this.jumpCount++;
      }

      this.jumpQueued = false;
    }

    // Restore jumping after landing.
    if (onGround) {
      this.jumpCount = 0;
    }

    const isMoving = Math.abs(body.velocity.x) > 15;
    const isAirborne = !onGround;

    if (isAirborne) {
      this.player.setTexture("hero-idle", 0);
    } else if (isMoving) {
      const frame = Math.floor(this.time.now / 110) % 2;
      this.player.play("hero-walk", true);
    } else {
      this.player.play("hero-idle", true);
    }

    this.player.setFlipX(this.facing === "left");

    const distance = Math.max(0, Math.floor(this.player.x - 100));
    this.statusText.setText(`${distance} M  //  LV ${this.level}`);
    this.advanceLevel();

    // Clear held jump after the input is released.
    if (!this.touch.jump) {
      // Keyboard jumping is queued only on keydown.
    }
  }

  private spawnFallingFire() {
    if (this.time.now < this.nextFireSpawn) return;

    const camera = this.cameras.main;
    const x = Phaser.Math.Between(Math.floor(camera.worldView.left), Math.ceil(camera.worldView.right));
    const fire = this.add.sprite(x, camera.worldView.top - 24, "fire")
      .setScale(Phaser.Math.FloatBetween(0.18, 0.24))
      .setDepth(3)
      .play("falling-fire");
    this.physics.add.existing(fire);
    const fireBody = fire.body as Phaser.Physics.Arcade.Body;
    fireBody.setAllowGravity(false);
    fireBody.setImmovable(true);
    fireBody.setSize(34, 48);

    let fireTween: Phaser.Tweens.Tween | undefined;
    this.physics.add.overlap(this.player, fire, () => {
      if (!this.isDead) this.killPlayer();
      fireTween?.stop();
      fire.destroy();
    });

    const fallDistance = camera.height + 100;
    const duration = Phaser.Math.Between(2600, 4200);

    fireTween = this.tweens.add({
      targets: fire,
      y: fire.y + fallDistance,
      x: x + Phaser.Math.Between(-70, 70),
      angle: Phaser.Math.Between(-12, 12),
      duration,
      ease: "Linear",
      onUpdate: () => {
        if (fire.active) fireBody.updateFromGameObject();
      },
      onComplete: () => fire.destroy(),
    });

    this.nextFireSpawn = this.time.now + Phaser.Math.Between(350, 850);
  }

  private killPlayer() {
    if (this.isDead) return;
    console.log('dead called')
    this.isDead = true;
    this.player.setAcceleration(0, 0);
    this.player.setVelocity(0, 0);
    // Keep the display object alive and visible during the death animation.
    // The scene update is already gated by isDead, so physics can be stopped
    // without disabling the sprite itself.
    this.player.body?.stop();
    if (this.player.body) {
      this.player.body.enable = false;
    }
    this.player.play("hero-death");
    this.player.once(Phaser.Animations.Events.ANIMATION_COMPLETE, (animation: Phaser.Animations.Animation) => {
      if (animation.key === "hero-death") {
        this.player.setTexture("hero-death", 6);
      }
    });
    this.deathLabel.setVisible(true);
    this.cameras.main.flash(220, 245, 72, 114);
  }

  private restartPlayer() {
    this.horizontalSpeedMultiplier = 1;
    this.nextSpeedIncrease = this.time.now + 10_000;
    this.player.setMaxVelocity(300, 850);
    if (this.isDead) {
      this.player.enableBody(true, 100, 430, true, true);
      this.player.play("hero-idle");
      this.deathLabel.setVisible(false);
      this.isDead = false;
    } else {
      this.player.setPosition(100, 560);
    }
    this.player.setVelocity(0, 0);
    this.player.setAcceleration(0, 0);
    this.jumpCount = 0;
    this.lastGrounded = false;
    this.cameras.main.flash(150, 6, 245, 233);
  }
}



