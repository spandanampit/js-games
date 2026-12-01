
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

  constructor() {
    super("GameScene");
  }

  preload() {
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
    this.anims.create({ key: "hero-idle", frames: this.anims.generateFrameNumbers("hero-idle", { start: 0, end: 2 }), frameRate: 5, repeat: -1 });
    this.anims.create({ key: "hero-walk", frames: this.anims.generateFrameNumbers("hero-walk", { start: 0, end: 7 }), frameRate: 10, repeat: -1 });
    this.anims.create({ key: "hero-attack", frames: this.anims.generateFrameNumbers("hero-attack1", { start: 0, end: 7 }), frameRate: 12, repeat: 0 });
    this.anims.create({ key: "hero-defend", frames: this.anims.generateFrameNumbers("hero-defend", { start: 0, end: 7 }), frameRate: 10, repeat: 0 });
  }

  private createBackground() {
    const { width, height } = this.scale;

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

    // Keep dimensions available to the level builder.
    void width;
  }

  private createLevel() {
    const worldWidth = 3600;
    const worldHeight = 700;

    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);

    const platforms = this.physics.add.staticGroup();

    const addPlatform = (
      x: number,
      y: number,
      width: number,
      height = 24,
    ) => {
      const platform = this.add.rectangle(
        x,
        y,
        width,
        height,
        0x17253e,
      );

      this.add.rectangle(
        x,
        y - height / 2,
        width,
        4,
        0x06f5e9,
      ).setDepth(1);

      platforms.add(platform);
      return platform;
    };

    // Ground sections with gaps.
    addPlatform(300, 560, 600, 36);
    addPlatform(1030, 560, 500, 36);
    addPlatform(1730, 560, 600, 36);
    addPlatform(2550, 560, 700, 36);
    addPlatform(3400, 560, 400, 36);

    // Raised rooftops.
    addPlatform(720, 400, 160, 22);
    addPlatform(960, 345, 140, 22);
    addPlatform(1280, 390, 180, 22);
    addPlatform(1540, 335, 150, 22);
    addPlatform(1950, 405, 180, 22);
    addPlatform(2240, 350, 160, 22);
    addPlatform(2470, 400, 160, 22);
    addPlatform(2790, 335, 200, 22);
    addPlatform(3110, 390, 180, 22);
    addPlatform(3370, 320, 180, 22);

    this.physics.add.collider(this.player, platforms);

    // A glowing goal marker at the far end.
    const goal = this.add.rectangle(
      3510,
      555,
      24,
      90,
      0xf472ff,
      0.85,
    );
    goal.setDepth(-1);
    this.tweens.add({
      targets: goal,
      alpha: 0.3,
      duration: 650,
      yoyo: true,
      repeat: -1,
    });

    // Store level limits for the HUD and restart logic.
    this.registry.set("worldWidth", worldWidth);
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

    this.add.text(18, 16, "CYBER NINJA", {
      fontFamily: "monospace",
      fontSize: "18px",
      color: "#06f5e9",
      fontStyle: "bold",
    }).setScrollFactor(0).setDepth(21);

    this.add.text(18, 43, "ROOFTOP RUN  //  SECTOR 01", {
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

    this.scale.on("resize", (size: Phaser.Structs.Size) => {
      this.statusText.setPosition(size.width - 180, 20);
    });
  }

  private setupCamera() {
    this.cameras.main.setBounds(
      0,
      0,
      3600,
      this.scale.height,
    );
    this.cameras.main.startFollow(this.player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(100, 40);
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
        this.restartPlayer();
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
    if (!this.player?.active) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down || body.touching.down;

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
      this.player.setAccelerationX(-1200);
      this.facing = "left";
    } else if (right && !left) {
      this.player.setAccelerationX(1200);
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
    this.statusText.setText(`${distance} M`);

    // Fall recovery.
    if (this.player.y > 780) {
      this.restartPlayer();
    }

    // Clear held jump after the input is released.
    if (!this.touch.jump) {
      // Keyboard jumping is queued only on keydown.
    }
  }

  private restartPlayer() {
    this.player.setPosition(100, 560);
    this.player.setVelocity(0, 0);
    this.player.setAcceleration(0, 0);
    this.jumpCount = 0;
    this.lastGrounded = false;
    this.cameras.main.flash(150, 6, 245, 233);
  }
}



