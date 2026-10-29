/**
 * 프로젝터용 Phaser 씬: 패럴랙스 배경, 빛줄기·입자, 소망부 버스, 승객 캐릭터, EXP/레벨업 효과.
 *
 * 설계 원칙
 * - 씬은 게임 규칙을 모른다. PublicView(공개 상태)를 받아 "이전 상태와의 차이"만 연출한다.
 *   예) exp 증가 → +EXP 효과, level 증가 → 레벨업 효과, questionIndex 변경 → 버스 이동
 *   그래서 새로고침하면 효과 없이 현재 상태로 즉시 복원되고, 같은 상태가 두 번 와도 효과가 중복되지 않는다.
 * - 픽셀 스프라이트는 회전·비정수 확대를 하지 않는다. 움직임은 정수 이동과 프레임 교체로만 표현한다.
 * - 3D는 쓰지 않는다. 깊이감은 레이어 속도 차이, 빛은 가산(ADD) 합성으로 낸다.
 */
import Phaser from 'phaser';
import { createAvatarSheet, AVATAR_H, AVATAR_W } from '../art/avatar';
import { BUS_LAYOUT, drawBus, drawBusShadow, drawGlassReflection, drawWheelSheet, seatSlotX, WHEEL_FRAMES } from '../art/bus';
import { PAL } from '../art/palette';
import { drawBanner, drawDot, drawLightPillar, drawPuff, drawSparkle } from '../art/sprites';
import { getTheme, THEME_LABELS, type StageTheme, type ThemeKey } from '../art/themes';
import type { PublicParticipant, PublicView } from '../game/publicView';
import type { StageId, StageMeta } from '../game/types';
import { FONT } from '../shared/fonts';
import type { ViewSource } from '../shared/gameStore';

export const GAME_W = 960;
export const GAME_H = 540;
const BUS_X = 50;
const BUS_Y = 336;
const MAX_SPEED = 9; // 도로 레이어 기준 프레임당 이동 픽셀
const TRAVEL_MS = 3000;
const STAGE_TRAVEL_MS = 4200;
const WHEEL_STEP = (2 * Math.PI * BUS_LAYOUT.wheelR) / (5 * WHEEL_FRAMES); // 바퀴 1프레임당 이동 거리

export interface TravelInfo {
  toIndex: number;
  stageChanged: boolean;
  stage: StageMeta | null;
  label?: string; // 디자인 미리보기용 테마 이름
}

/** React에서 씬을 직접 조작할 때 쓰는 기능 (디자인 데모 전용) */
export interface SceneApi {
  previewTheme(key: ThemeKey): void;
}

/** 씬 ↔ React 연결 */
export interface SceneBridge {
  source: ViewSource;
  themeFor(stage: StageId): ThemeKey;
  onTravelStart(info: TravelInfo): void;
  onArrive(questionIndex: number): void;
  onReady?(api: SceneApi): void;
}

interface Passenger {
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  centerX: number; // 버스 컨테이너 기준
  baseY: number;
  phase: number; // 숨쉬기 위상
  hop: { v: number }; // 점프 오프셋 (트윈 대상)
  nextBlink: number;
  blinkUntil: number;
  cheerUntil: number;
}

interface ThemeObjects {
  sky: Phaser.GameObjects.Image;
  layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[];
  rays: Phaser.GameObjects.Image | null;
  emitters: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; drift: number }[];
}

export class BusScene extends Phaser.Scene {
  private view: PublicView | null = null;
  private themeKey: ThemeKey | null = null;
  private theme: StageTheme | null = null;
  private themeObjects: ThemeObjects | null = null;
  private busContainer!: Phaser.GameObjects.Container;
  private busParts: Phaser.GameObjects.Image[] = []; // 환경광 색을 입힐 부품
  private wheels: Phaser.GameObjects.Image[] = [];
  private headGlow!: Phaser.GameObjects.Image;
  private exhaust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private passengers = new Map<string, Passenger>();
  private speed = 0;
  private wheelDistance = 0;
  private travel: { tween: Phaser.Tweens.Tween; target: number; pendingTheme: ThemeKey | null } | null = null;
  private cleanups: (() => void)[] = [];

  constructor(private readonly bridge: SceneBridge) {
    super('bus');
  }

  preload(): void {
    // 사진 기반 얼굴 PNG가 지정된 참가자만 로드
    for (const p of this.bridge.source.getView().participants) {
      if (p.avatar.faceImage) this.load.image(`face-${p.id}`, p.avatar.faceImage);
    }
  }

  create(): void {
    this.createTextures();
    const initial = this.bridge.source.getView();
    this.createBus();
    this.applyTheme(this.bridge.themeFor(initial.stage?.id ?? 1));
    this.applyView(initial, true);

    this.cleanups.push(
      this.bridge.source.subscribe(() => this.applyView(this.bridge.source.getView(), false)),
      this.bridge.source.onSkipTravel(() => this.skipTravel()),
    );
    const cleanup = () => this.cleanups.splice(0).forEach((fn) => fn());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    this.bridge.onReady?.({ previewTheme: (key) => this.previewTheme(key) });
  }

  update(time: number, delta: number): void {
    const step = (this.speed * delta) / 16.67;
    if (step > 0 && this.themeObjects) {
      for (const l of this.themeObjects.layers) l.sprite.tilePositionX += step * l.factor;
      for (const { emitter, drift } of this.themeObjects.emitters) {
        emitter.forEachAlive((p) => { p.x -= step * drift; }, this);
      }
      this.wheelDistance += step;
      const frame = Math.floor(this.wheelDistance / WHEEL_STEP) % WHEEL_FRAMES;
      this.wheels.forEach((w) => w.setFrame(frame));
      this.busContainer.y = BUS_Y + (this.speed > 1 && Math.floor(time / 110) % 2 ? -1 : 0);
    }
    this.exhaust.emitting = this.speed > 0.5;

    // 승객 대기 동작: 숨쉬기(1px), 깜빡임, 환호 표정
    for (const p of this.passengers.values()) {
      if (!p.sprite.visible) continue;
      if (time > p.nextBlink) {
        p.blinkUntil = time + 130;
        p.nextBlink = time + 2200 + Math.random() * 3800;
      }
      p.sprite.setFrame(time < p.cheerUntil ? 2 : time < p.blinkUntil ? 1 : 0);
      const breath = Math.sin(time / 650 + p.phase) > 0.7 ? 1 : 0;
      p.sprite.y = p.baseY + Math.round(p.hop.v) + breath;
    }
  }

  // ───────────────────────── 텍스처 ─────────────────────────

  private addSheet(key: string, canvas: HTMLCanvasElement, frameW: number, frameH: number, count: number): void {
    const tex = this.textures.addCanvas(key, canvas)!;
    for (let i = 0; i < count; i++) tex.add(i, 0, i * frameW, 0, frameW, frameH);
  }

  private createTextures(): void {
    const wheelSize = BUS_LAYOUT.wheelR * 2 + 3;
    this.textures.addCanvas('bus', drawBus().toCanvas());
    this.textures.addCanvas('bus-glass', drawGlassReflection().toCanvas());
    this.textures.addCanvas('bus-shadow', drawBusShadow().toCanvas());
    this.addSheet('wheel', drawWheelSheet().toCanvas(), wheelSize, wheelSize, WHEEL_FRAMES);
    this.textures.addCanvas('sparkle', drawSparkle().toCanvas());
    this.textures.addCanvas('pillar', drawLightPillar().toCanvas());
    this.textures.addCanvas('banner', drawBanner().toCanvas());
    this.textures.addCanvas('puff', drawPuff().toCanvas());
    this.textures.addCanvas('px1', drawDot(1).toCanvas());
    this.textures.addCanvas('px2', drawDot(2).toCanvas());

    // 전조등 빛 (부드러운 그라디언트)
    const glow = document.createElement('canvas');
    glow.width = 128;
    glow.height = 128;
    const g = glow.getContext('2d')!;
    // 그라디언트가 캔버스 안에서 완전히 0이 되도록 반지름 < 캔버스 절반 (모서리 사각형 방지)
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,248,210,0.95)');
    grad.addColorStop(0.25, 'rgba(255,236,170,0.4)');
    grad.addColorStop(1, 'rgba(255,230,160,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    this.textures.addCanvas('headglow', glow);
  }

  // ───────────────────────── 버스 ─────────────────────────

  private createBus(): void {
    const L = BUS_LAYOUT;
    this.add.image(BUS_X - 20, BUS_Y + L.wheelY + L.wheelR - 6, 'bus-shadow').setOrigin(0).setDepth(9);
    this.busContainer = this.add.container(BUS_X, BUS_Y).setDepth(10);
    const body = this.add.image(0, 0, 'bus').setOrigin(0);
    this.busContainer.add(body);
    this.busParts.push(body);

    const labels: Phaser.GameObjects.Text[] = [];
    for (const p of this.bridge.source.getView().participants) {
      const key = `avatar-${p.id}`;
      const faceKey = `face-${p.id}`;
      const face = this.textures.exists(faceKey)
        ? (this.textures.get(faceKey).getSourceImage() as HTMLImageElement)
        : undefined;
      if (!this.textures.exists(key)) this.addSheet(key, createAvatarSheet(p.avatar, face), AVATAR_W, AVATAR_H, 3);

      const centerX = seatSlotX(p.seat) + L.slotW / 2;
      const baseY = L.windowY + L.windowH;
      const sprite = this.add.image(centerX, baseY, key, 0).setOrigin(0.5, 1).setVisible(false);
      const label = this.add.text(centerX, L.nameStripY + L.nameStripH / 2, p.name, {
        fontFamily: FONT.condensed, fontSize: '12px', color: '#ffffff',
      }).setOrigin(0.5, 0.5).setVisible(false);
      this.busContainer.add(sprite);
      labels.push(label);
      this.busParts.push(sprite);
      this.passengers.set(p.id, {
        sprite, label, centerX, baseY,
        phase: Math.random() * Math.PI * 2,
        hop: { v: 0 },
        nextBlink: Math.random() * 4000,
        blinkUntil: 0,
        cheerUntil: 0,
      });
    }
    this.busContainer.add(this.add.image(0, 0, 'bus-glass').setOrigin(0));
    this.busContainer.add(labels);
    this.busContainer.add(
      this.add.text(L.width / 2 - 20, L.logoY + 1, '소망부', {
        fontFamily: FONT.base, fontStyle: 'bold', fontSize: '24px', color: '#e8554e',
        stroke: '#ffffff', strokeThickness: 4,
      }).setOrigin(0.5, 0.5),
    );
    this.wheels = L.wheelXs.map((x) => this.add.image(x, L.wheelY, 'wheel', 0));
    this.busContainer.add(this.wheels);
    this.busParts.push(...this.wheels);
    this.headGlow = this.add.image(L.width - 2, 99, 'headglow').setOrigin(0.5, 0.5).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.busContainer.add(this.headGlow);

    this.exhaust = this.add.particles(BUS_X - 2, BUS_Y + 118, 'puff', {
      speedX: { min: -46, max: -22 },
      speedY: { min: -14, max: -3 },
      lifespan: 900,
      frequency: 110,
      alpha: { start: 0.75, end: 0 },
      emitting: false,
    }).setDepth(9);
  }

  // ───────────────────────── 배경 테마 ─────────────────────────

  /** 테마 교체: 기존 배경 오브젝트를 지우고 새 레이어·빛·입자를 만든다 */
  private applyTheme(key: ThemeKey): void {
    if (this.themeKey === key) return;
    this.themeKey = key;
    const theme = getTheme(key);
    this.theme = theme;
    const old = this.themeObjects;
    if (old) {
      old.sky.destroy();
      old.layers.forEach((l) => l.sprite.destroy());
      old.rays?.destroy();
      old.emitters.forEach((e) => e.emitter.destroy());
    }
    const tex = (name: string, canvas: HTMLCanvasElement) => {
      const k = `${key}-${name}`;
      if (!this.textures.exists(k)) this.textures.addCanvas(k, canvas);
      return k;
    };
    const sky = this.add.image(0, 0, tex('sky', theme.sky)).setOrigin(0).setDepth(0);
    const layers = theme.layers.map((layer, i) => ({
      factor: layer.factor,
      sprite: this.add.tileSprite(0, layer.y, GAME_W, layer.canvas.height, tex(`layer${i}`, layer.canvas))
        .setOrigin(0).setDepth(layer.front ? 20 : 1 + i * 0.01),
    }));
    let rays: Phaser.GameObjects.Image | null = null;
    if (theme.rays) {
      rays = this.add.image(0, 0, tex('rays', theme.rays)).setOrigin(0).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: rays, alpha: { from: 1, to: 0.6 }, duration: 3200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    const emitters = theme.particles.map((spec) => {
      const emitter = this.add.particles(0, 0, spec.size === 2 ? 'px2' : 'px1', {
        x: { min: spec.x[0], max: spec.x[1] },
        y: { min: spec.y[0], max: spec.y[1] },
        speedX: { min: spec.speedX[0], max: spec.speedX[1] },
        speedY: { min: spec.speedY[0], max: spec.speedY[1] },
        lifespan: spec.lifespan,
        frequency: spec.frequency,
        tint: spec.color,
        blendMode: spec.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
        alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, t: number) => Math.sin(t * Math.PI) * spec.alpha },
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(8);
      emitter.fastForward(spec.lifespan, 50); // 처음부터 입자가 떠 있도록
      return { emitter, drift: spec.drift };
    });
    this.themeObjects = { sky, layers, rays, emitters };

    // 버스·승객에 환경광 적용, 전조등 밝기
    this.busParts.forEach((part) => part.setTint(theme.ambient));
    this.headGlow.setAlpha(theme.headlight * 0.85);
  }

  // ───────────────────────── 상태 반영 ─────────────────────────

  private applyView(view: PublicView, initial: boolean): void {
    const prev = this.view;
    this.view = view;
    const prevById = new Map(prev?.participants.map((p) => [p.id, p]));
    for (const p of view.participants) this.syncPassenger(p, initial ? undefined : prevById.get(p.id));

    if (initial || !prev) {
      this.bridge.onArrive(view.questionIndex);
      return;
    }
    if (view.phase === 'lobby' && prev.phase !== 'lobby') {
      // 게임 초기화
      this.stopTravel();
      this.applyTheme(this.bridge.themeFor(1));
      this.bridge.onArrive(view.questionIndex);
      return;
    }
    if (view.phase === 'playing' && view.questionIndex !== prev.questionIndex) {
      const key = this.bridge.themeFor(view.stage?.id ?? 1);
      this.travelTo(view.questionIndex, key, { toIndex: view.questionIndex, stageChanged: key !== this.themeKey, stage: view.stage });
    }
    if (view.phase === 'finished' && prev.phase !== 'finished') {
      this.stopTravel();
      this.bridge.onArrive(view.questionIndex);
    }
  }

  /** 승객 1명의 탑승/이름표/EXP 변화 반영. before가 없으면 효과 없이 즉시 반영 */
  private syncPassenger(p: PublicParticipant, before: PublicParticipant | undefined): void {
    const s = this.passengers.get(p.id);
    if (!s) return;
    s.label.setVisible(p.boarded);
    s.label.setColor(p.correctThisQuestion ? '#ffe066' : '#ffffff');

    if (!before) {
      s.sprite.setVisible(p.boarded);
      return;
    }
    if (p.boarded && !before.boarded) this.boardEffect(s);
    if (!p.boarded && before.boarded) s.sprite.setVisible(false);

    const delta = p.exp - before.exp;
    if (delta !== 0 && p.boarded) this.expEffect(s, delta, p.level > before.level ? p.level : null);
  }

  // ───────────────────────── 이동 ─────────────────────────

  /** 디자인 데모: 문제 변경 없이 테마만 바꾸며 이동 연출 */
  private previewTheme(key: ThemeKey): void {
    const index = this.view?.questionIndex ?? -1;
    this.travelTo(index, key, { toIndex: index, stageChanged: key !== this.themeKey, stage: null, label: THEME_LABELS[key] });
  }

  private travelTo(target: number, key: ThemeKey, info: TravelInfo): void {
    this.stopTravel();
    this.bridge.onTravelStart(info);
    const progress = { t: 0 };
    const pendingTheme = key !== this.themeKey ? key : null;
    const tween = this.tweens.add({
      targets: progress,
      t: 1,
      duration: pendingTheme ? STAGE_TRAVEL_MS : TRAVEL_MS,
      onUpdate: () => {
        this.speed = Math.sin(progress.t * Math.PI) * MAX_SPEED;
        if (this.travel?.pendingTheme && progress.t >= 0.45) this.swapThemeWithFade(this.travel.pendingTheme);
      },
      onComplete: () => this.finishTravel(),
    });
    this.travel = { tween, target, pendingTheme };
  }

  private swapThemeWithFade(key: ThemeKey): void {
    if (this.travel) this.travel.pendingTheme = null;
    const cam = this.cameras.main;
    cam.fadeOut(220, 0, 0, 0);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.applyTheme(key);
      cam.fadeIn(260, 0, 0, 0);
    });
  }

  /** 진행자의 '이동 건너뛰기' */
  private skipTravel(): void {
    if (!this.travel) return;
    const { pendingTheme } = this.travel;
    this.travel.tween.stop();
    if (pendingTheme) this.applyTheme(pendingTheme);
    this.cameras.main.resetFX();
    this.finishTravel();
  }

  private stopTravel(): void {
    if (!this.travel) return;
    const { pendingTheme } = this.travel;
    this.travel.tween.stop();
    if (pendingTheme) this.applyTheme(pendingTheme);
    this.travel = null;
    this.speed = 0;
  }

  private finishTravel(): void {
    const target = this.travel?.target ?? this.view?.questionIndex ?? -1;
    this.travel = null;
    this.speed = 0;
    this.busContainer.y = BUS_Y;
    // 정차할 때 앞으로 살짝 쏠렸다 돌아오는 브레이크 반동 (정수 2px)
    this.tweens.add({ targets: this.busContainer, x: BUS_X + 2, duration: 90, yoyo: true, ease: 'Stepped' });
    this.bridge.onArrive(target);
  }

  // ───────────────────────── 효과 ─────────────────────────

  private boardEffect(s: Passenger): void {
    s.sprite.setVisible(true);
    s.hop.v = -18;
    this.tweens.add({ targets: s.hop, v: 0, duration: 420, ease: 'Bounce.Out' });
    s.cheerUntil = this.time.now + 700;
    this.sparkleBurst(s, 6, [0x9fe8ff, 0xffffff]);
  }

  private expEffect(s: Passenger, delta: number, newLevel: number | null): void {
    const x = BUS_X + s.centerX;
    const y = BUS_Y + BUS_LAYOUT.windowY - 2;
    const gain = delta > 0;
    const text = this.add.text(x, y, `${gain ? '+' : ''}${delta} EXP`, {
      fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px',
      color: gain ? '#fff36b' : '#c8c8d0', stroke: PAL.outline, strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(50);
    this.tweens.add({ targets: text, y: y - 24, duration: 900, ease: 'Stepped', easeParams: [12] });
    this.tweens.add({ targets: text, alpha: 0, delay: 1000, duration: 500, onComplete: () => text.destroy() });
    if (!gain) return;

    s.cheerUntil = this.time.now + (newLevel ? 1700 : 1000);
    this.tweens.add({ targets: s.hop, v: -7, duration: 130, yoyo: true, repeat: 1, ease: 'Quad.Out' });
    if (newLevel !== null) this.levelUpEffect(s, newLevel);
    else this.sparkleBurst(s, 6, [0xfff36b, 0xffffff]);
  }

  /** 레벨업: 빛기둥 → 리본 배너 → 반짝이 폭발 → 캐릭터 깜빡임 (약 1.5초) */
  private levelUpEffect(s: Passenger, level: number): void {
    const x = BUS_X + s.centerX;
    const bottom = BUS_Y + BUS_LAYOUT.windowY + BUS_LAYOUT.windowH;
    const pillar = this.add.image(x, bottom, 'pillar').setOrigin(0.5, 1).setDepth(49).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.tweens.add({
      targets: pillar, alpha: 1, duration: 260, ease: 'Stepped', easeParams: [4], yoyo: true, hold: 700,
      onComplete: () => pillar.destroy(),
    });

    const bannerY = BUS_Y + BUS_LAYOUT.windowY - 54; // +EXP 글자 위쪽
    const banner = this.add.container(x, bannerY + 8).setDepth(52).setAlpha(0);
    banner.add(this.add.image(0, 0, 'banner'));
    banner.add(this.add.text(0, 0, `Lv.${level} UP!`, {
      fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#5a2a00',
    }).setOrigin(0.5, 0.5));
    this.tweens.add({ targets: banner, y: bannerY, alpha: 1, duration: 240, ease: 'Stepped', easeParams: [4] });
    this.tweens.add({ targets: banner, alpha: 0, y: bannerY - 6, delay: 1400, duration: 300, ease: 'Stepped', easeParams: [3], onComplete: () => banner.destroy() });

    this.sparkleBurst(s, 18, [0xfff36b, 0xffffff, 0xffb703]);
    const ambient = this.theme?.ambient ?? 0xffffff;
    let count = 0;
    this.time.addEvent({
      delay: 90, repeat: 5,
      callback: () => (count++ % 2 === 0 ? s.sprite.setTintFill(0xffffff) : s.sprite.setTint(ambient)),
    });
  }

  private sparkleBurst(s: Passenger, count: number, tints: number[]): void {
    const emitter = this.add.particles(BUS_X + s.centerX, BUS_Y + s.baseY - 16, 'px2', {
      speed: { min: 40, max: 95 },
      angle: { min: 200, max: 340 },
      gravityY: 140,
      lifespan: 750,
      tint: tints,
      blendMode: Phaser.BlendModes.ADD,
      alpha: { start: 1, end: 0 },
      emitting: false,
    }).setDepth(53);
    emitter.explode(count);
    this.time.delayedCall(900, () => emitter.destroy());
  }
}
