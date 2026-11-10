import { legacyLevel } from '../game/level';
/**
 * 구원열차(열차) 데모 씬 (기존 게임 BusScene과 별도).
 * - 기관차 1량 + 객차 N량(5명씩), 오른쪽으로 달리는 횡스크롤
 * - 출발: 기적 증기 → 기관차부터 객차 순서로 덜컹(연결기 유격) / 정차: 브레이크 불꽃 + 증기 + 앞으로 쏠림
 * - 카메라: whole(전체 고정) / focus(정답자 객차를 정수 2배로 잠깐 확대, 깜빡임 없이 바로 전환)
 * - 회전·비정수 확대 없이 프레임 교체와 정수 이동만 사용 (픽셀 깨짐 방지)
 */
import Phaser from 'phaser';
import { drawLevelBadge } from '../art/busV2';
import { CHIBI_EXPRESSIONS, CHIBI_W, createChibiSheet } from '../art/chibi';
import { PAL } from '../art/palette';
import { PixelBuffer } from '../art/pixelBuffer';
import { drawBanner, drawDot, drawLightPillar } from '../art/sprites';
import { createForestV2 } from '../art/themes/forestV2';
import type { StageTheme } from '../art/themes/types';
import {
  drawCar, drawCarGlass, drawCoupler, drawCouplingRod, drawDriveWheels, drawLoco, drawSmallWheels, TRAIN_PAL,
} from '../art/train';
import { type TrainLayout, trainSlot } from '../art/trainLayout';
import { shadedBlob } from '../art/brush';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { FONT } from '../shared/fonts';
import type { ViewSource } from '../shared/gameStore';
import type { CastMember } from '../design2/demoCast';
import type { NameMode } from '../design2/sceneV2';

export type CameraMode = 'whole' | 'focus';
export const RAIL_Y = 434;
const FOCUS_MS = 2600;
const DRIVE_X = [62, 104];
const CRANK = 6;

export function trainOrigin(l: TrainLayout): { x: number; y: number } {
  return { x: Math.round((960 - l.width) / 2), y: RAIL_Y - l.railY };
}

export interface FocusInfo {
  car: number;
  ids: string[];
}

export interface TrainApi {
  setNameMode(mode: NameMode): void;
  setCameraMode(mode: CameraMode): void;
}

export interface TrainBridge {
  source: ViewSource;
  layout: TrainLayout;
  cast: CastMember[];
  nameMode: NameMode;
  cameraMode: CameraMode;
  onTravel(moving: boolean): void;
  onFocus(info: FocusInfo | null): void;
  onReady?(api: TrainApi): void;
}

interface Seat {
  car: number;
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  badge: Phaser.GameObjects.Image;
  highlight: Phaser.GameObjects.Image;
  localX: number; // 객차 기준
  phase: number;
  hop: { v: number };
  nextBlink: number;
  blinkUntil: number;
  cheerUntil: number;
  focusUntil: number;
}

const FRAME = Object.fromEntries(CHIBI_EXPRESSIONS.map((e, i) => [e, i])) as Record<(typeof CHIBI_EXPRESSIONS)[number], number>;
let theme: StageTheme | null = null;

export class SceneTrain extends Phaser.Scene {
  private view!: PublicView;
  private origin = { x: 0, y: 0 };
  private loco!: Phaser.GameObjects.Container;
  private cars: Phaser.GameObjects.Container[] = [];
  private seats = new Map<string, Seat>();
  private driveWheels: Phaser.GameObjects.Image[] = [];
  private smallWheels: Phaser.GameObjects.Image[] = [];
  private rod!: Phaser.GameObjects.Image;
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private drifting: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; drift: number }[] = [];
  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speed = 0;
  private dist = 0;
  private nameMode: NameMode;
  private cameraMode: CameraMode;
  private focusTimer: Phaser.Time.TimerEvent | null = null;
  private cleanups: (() => void)[] = [];

  constructor(private readonly bridge: TrainBridge) {
    super('train');
    this.nameMode = bridge.nameMode;
    this.cameraMode = bridge.cameraMode;
  }

  create(): void {
    this.origin = trainOrigin(this.bridge.layout);
    this.cameras.main.setBounds(0, 0, 960, 540); // 확대 시 화면 밖(검은 영역)이 보이지 않도록
    this.makeTextures();
    this.makeBackground();
    this.makeTrain();
    this.view = this.bridge.source.getView();
    this.view.participants.forEach((p) => this.syncSeat(p, undefined));
    this.applyNameMode();
    this.cleanups.push(this.bridge.source.subscribe(() => this.onView(this.bridge.source.getView())));
    const cleanup = () => this.cleanups.splice(0).forEach((fn) => fn());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    this.bridge.onReady?.({
      setNameMode: (m) => { this.nameMode = m; this.applyNameMode(); },
      setCameraMode: (m) => { this.cameraMode = m; if (m === 'whole') this.endFocus(); },
    });
  }

  update(time: number, delta: number): void {
    const l = this.bridge.layout;
    const step = (this.speed * delta) / 16.67;
    if (step > 0) {
      this.layers.forEach((x) => (x.sprite.tilePositionX += step * x.factor));
      this.drifting.forEach(({ emitter, drift }) => emitter.forEachAlive((p) => { p.x -= step * drift; }, this));
      this.dist += step;
      const theta = this.dist / l.driveR;
      this.driveWheels.forEach((w) => w.setFrame(Math.floor(theta / (Math.PI / 16)) % 4));
      this.smallWheels.forEach((w) => w.setFrame(Math.floor(this.dist / 3) % 4));
      this.rod.setPosition(DRIVE_X[0]! - 3 + Math.round(Math.cos(theta) * CRANK), l.driveY - 2 + Math.round(Math.sin(theta) * CRANK));
      const bob = this.speed > 1 && Math.floor(time / 120) % 2 ? -1 : 0;
      this.loco.y = this.origin.y + bob;
      this.cars.forEach((c, i) => (c.y = this.origin.y + (this.speed > 1 && Math.floor(time / 120 + i) % 2 ? -1 : 0)));
    }
    this.smoke.frequency = this.speed > 0.5 ? 60 : 240;

    const anyFocus = [...this.seats.values()].some((s) => time < s.focusUntil);
    for (const s of this.seats.values()) {
      if (!s.sprite.visible) continue;
      if (time > s.nextBlink) { s.blinkUntil = time + 130; s.nextBlink = time + 2200 + Math.random() * 3800; }
      s.sprite.setFrame(time < s.cheerUntil ? (s.focusUntil - time > 1800 ? FRAME.cheer : FRAME.happy) : time < s.blinkUntil ? FRAME.blink : FRAME.normal);
      s.sprite.y = l.windowY + l.windowH + Math.round(s.hop.v) + (Math.sin(time / 650 + s.phase) > 0.7 ? 1 : 0);
      const focused = time < s.focusUntil;
      s.sprite.setTint(anyFocus && !focused ? 0x8a90a8 : 0xffffff);
      s.highlight.setVisible(focused && (time > s.focusUntil - 2200 || Math.floor(time / 120) % 2 === 0));
    }
  }

  // ───────── 구성 ─────────

  private addTex(key: string, buf: PixelBuffer | HTMLCanvasElement, frameW?: number, frames = 1): void {
    if (this.textures.exists(key)) return;
    const canvas = buf instanceof PixelBuffer ? buf.toCanvas() : buf;
    const tex = this.textures.addCanvas(key, canvas)!;
    if (frameW) for (let i = 0; i < frames; i++) tex.add(i, 0, i * frameW, 0, frameW, canvas.height);
  }

  private makeTextures(): void {
    const l = this.bridge.layout;
    this.addTex('t-loco', drawLoco(l));
    this.addTex('t-glass', drawCarGlass(l));
    this.addTex('t-coupler', drawCoupler(l));
    this.addTex('t-rod', drawCouplingRod(DRIVE_X[1]! - DRIVE_X[0]!));
    this.addTex('t-drive', drawDriveWheels(l.driveR), l.driveR * 2 + 3, 4);
    this.addTex('t-small9', drawSmallWheels(9), 21, 4);
    this.addTex('t-small8', drawSmallWheels(l.bogieR), l.bogieR * 2 + 3, 4);
    for (let i = 0; i < l.cars; i++) this.addTex(`t-car${i + 1}`, drawCar(l, i + 1));
    const hl = new PixelBuffer(l.slotW, l.windowH + 4);
    for (let y = 0; y < hl.height; y++) for (let x = 0; x < hl.width; x++) {
      if (x < 2 || y < 2 || x >= hl.width - 2 || y >= hl.height - 2) hl.set(x, y, (x + y) % 4 < 2 ? '#ffe066' : '#ffb703');
    }
    this.addTex('t-hl', hl);
    const smoke = new PixelBuffer(48, 16);
    [3, 5, 7].forEach((r, i) => shadedBlob(smoke, i * 16 + 8, 8, r, r, ['#8a8a98', '#b8b8c4', '#e6e6ee'], [-0.6, -0.8]));
    this.addTex('t-smoke', smoke, 16, 3);
    this.addTex('pillar', drawLightPillar());
    this.addTex('banner', drawBanner());
    this.addTex('px1', drawDot(1));
    this.addTex('px2', drawDot(2));
    const shadow = new PixelBuffer(l.width + 30, 10);
    for (let y = 0; y < 10; y++) for (let x = 0; x < shadow.width; x++) {
      const nx = (x - shadow.width / 2) / (shadow.width / 2);
      if (nx * nx * 0.5 + ((y - 5) / 5) ** 2 <= 1) shadow.set(x, y, '#10081855');
    }
    this.addTex('t-shadow', shadow);
    for (const c of this.bridge.cast) this.addTex(`chibi-${c.id}`, createChibiSheet(c.chibi), CHIBI_W, CHIBI_EXPRESSIONS.length);
  }

  private makeBackground(): void {
    theme ??= createForestV2('rail');
    const key = (n: string, c: HTMLCanvasElement) => { const k = `t-forest-${n}`; if (!this.textures.exists(k)) this.textures.addCanvas(k, c); return k; };
    this.add.image(0, 0, key('sky', theme.sky)).setOrigin(0).setDepth(0);
    this.layers = theme.layers.map((layer, i) => ({
      factor: layer.factor,
      sprite: this.add.tileSprite(0, layer.y, 960, layer.canvas.height, key(`l${i}`, layer.canvas)).setOrigin(0).setDepth(layer.front ? 20 : 1 + i * 0.01),
    }));
    if (theme.rays) {
      const rays = this.add.image(0, 0, key('rays', theme.rays)).setOrigin(0).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: rays, alpha: { from: 1, to: 0.6 }, duration: 3200, yoyo: true, repeat: -1 });
    }
    this.drifting = theme.particles.map((spec) => {
      const emitter = this.add.particles(0, 0, spec.size === 2 ? 'px2' : 'px1', {
        x: { min: spec.x[0], max: spec.x[1] }, y: { min: spec.y[0], max: spec.y[1] },
        speedX: { min: spec.speedX[0], max: spec.speedX[1] }, speedY: { min: spec.speedY[0], max: spec.speedY[1] },
        lifespan: spec.lifespan, frequency: spec.frequency, tint: spec.color,
        blendMode: spec.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL,
        alpha: { onEmit: () => 0, onUpdate: (_p: unknown, _k: string, v: number) => Math.sin(v * Math.PI) * spec.alpha },
      } as Phaser.Types.GameObjects.Particles.ParticleEmitterConfig).setDepth(8);
      emitter.fastForward(spec.lifespan, 50);
      return { emitter, drift: spec.drift };
    });
  }

  private makeTrain(): void {
    const l = this.bridge.layout;
    const { x: ox, y: oy } = this.origin;
    this.add.image(ox - 15, oy + l.railY - 6, 't-shadow').setOrigin(0).setDepth(9);

    // 객차
    for (let i = 0; i < l.cars; i++) {
      const c = this.add.container(ox + l.carX[i]!, oy).setDepth(10);
      c.add(this.add.image(0, 0, `t-car${i + 1}`).setOrigin(0));
      for (const wx of [20, 40, l.carW - 40, l.carW - 20]) {
        const w = this.add.image(wx, l.bogieY, 't-small8', 0);
        c.add(w);
        this.smallWheels.push(w);
      }
      c.add(this.add.image(l.carW - 2, l.floorY + 2, 't-coupler').setOrigin(0));
      this.cars.push(c);
    }
    // 승객
    const glassPerCar = this.cars.map(() => [] as Phaser.GameObjects.GameObject[]);
    const overlayPerCar = this.cars.map(() => [] as Phaser.GameObjects.GameObject[]);
    for (const m of this.bridge.cast) {
      const s = trainSlot(l, m.seat);
      const localX = s.centerX - l.carX[s.car]!;
      const sprite = this.add.image(localX, l.windowY + l.windowH, `chibi-${m.id}`, 0).setOrigin(0.5, 1).setVisible(false);
      const label = this.add.text(localX, l.plateY + l.plateH / 2, m.name, { fontFamily: FONT.condensed, fontSize: '12px', color: '#ffe9a8' }).setOrigin(0.5);
      const badge = this.add.image(localX - l.slotW / 2 + 3, l.windowY + 16, 'px1').setOrigin(0);
      const highlight = this.add.image(localX - l.slotW / 2, l.windowY - 2, 't-hl').setOrigin(0).setVisible(false);
      glassPerCar[s.car]!.push(sprite);
      overlayPerCar[s.car]!.push(label, badge, highlight);
      this.seats.set(m.id, {
        car: s.car, sprite, label, badge, highlight, localX, phase: Math.random() * 6, hop: { v: 0 },
        nextBlink: Math.random() * 4000, blinkUntil: 0, cheerUntil: 0, focusUntil: 0,
      });
    }
    this.cars.forEach((c, i) => {
      c.add(glassPerCar[i]!);
      c.add(this.add.image(0, 0, 't-glass').setOrigin(0));
      c.add(overlayPerCar[i]!);
    });

    // 기관차
    this.loco = this.add.container(ox + l.locoX, oy).setDepth(11);
    this.loco.add(this.add.image(0, 0, 't-loco').setOrigin(0));
    for (const [x, r] of [[24, 9], [136, 9]] as const) {
      const w = this.add.image(x, l.railY - r - 1, 't-small9', 0);
      this.loco.add(w);
      this.smallWheels.push(w);
    }
    this.driveWheels = DRIVE_X.map((x) => this.add.image(x, l.driveY, 't-drive', 0));
    this.loco.add(this.driveWheels);
    this.rod = this.add.image(DRIVE_X[0]! - 3 + CRANK, l.driveY - 2, 't-rod').setOrigin(0);
    this.loco.add(this.rod);
    this.loco.add(this.add.text(25, 99, '소망부', { fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: TRAIN_PAL.brass[0], stroke: '#3a0c10', strokeThickness: 2 }).setOrigin(0.5));
    this.loco.add(this.add.text(92, 94, '구원열차', { fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#5a2a00' }).setOrigin(0.5));

    // 굴뚝 연기
    this.smoke = this.add.particles(ox + l.locoX + 123, oy + 14, 't-smoke', {
      frame: [0, 1, 2], speedX: { min: -14, max: 2 }, speedY: { min: -34, max: -18 }, lifespan: 1800, frequency: 240,
      alpha: { start: 0.9, end: 0 },
    }).setDepth(12);
    this.drifting.push({ emitter: this.smoke, drift: 0.9 });
  }

  private applyNameMode(): void {
    for (const s of this.seats.values()) {
      const boarded = s.sprite.visible;
      s.label.setVisible(boarded && this.nameMode === 'always');
      s.badge.setVisible(boarded && this.nameMode !== 'none');
    }
  }

  // ───────── 상태 반영 ─────────

  private onView(view: PublicView): void {
    const prev = this.view;
    this.view = view;
    const before = new Map(prev.participants.map((p) => [p.id, p]));
    view.participants.forEach((p) => this.syncSeat(p, before.get(p.id)));
    this.applyNameMode();
    if (view.questionIndex !== prev.questionIndex && view.phase === 'playing') this.travel();
  }

  private syncSeat(p: PublicParticipant, before: PublicParticipant | undefined): void {
    const s = this.seats.get(p.id);
    if (!s) return;
    const key = `lv-${legacyLevel(p.points)}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawLevelBadge(legacyLevel(p.points)).toCanvas());
    s.badge.setTexture(key);
    s.label.setColor(p.correctThisQuestion ? '#ffffff' : '#ffe9a8');
    if (!before) { s.sprite.setVisible(p.boarded); return; }
    const delta = p.points - before.points;
    if (delta > 0 && p.boarded) this.gainEffect(p.id, s, delta, legacyLevel(p.points) > legacyLevel(before.points) ? legacyLevel(p.points) : null);
  }

  /** 연결기 유격 때문에 기관차 → 1호차 → 2호차 … 순서로 덜컹 */
  private jolt(dir: 1 | -1): void {
    [this.loco, ...this.cars].forEach((c, i) => {
      const baseX = c.x;
      this.time.delayedCall(i * 90, () => this.tweens.add({ targets: c, x: baseX + 2 * dir, duration: 80, yoyo: true, ease: 'Stepped' }));
    });
  }

  private steamBurst(x: number, y: number, count: number): void {
    const e = this.add.particles(x, y, 't-smoke', {
      frame: [0, 1, 2], speedX: { min: -50, max: 50 }, speedY: { min: -30, max: 0 }, lifespan: 700, tint: 0xffffff, alpha: { start: 0.9, end: 0 }, emitting: false,
    }).setDepth(13);
    e.explode(count);
    this.time.delayedCall(900, () => e.destroy());
  }

  private travel(): void {
    const l = this.bridge.layout;
    const lx = this.origin.x + l.locoX;
    const ly = this.origin.y;
    this.endFocus();
    this.bridge.onTravel(true);
    this.steamBurst(lx + 55, ly + 50, 8); // 기적
    this.steamBurst(lx + 130, ly + 140, 10); // 실린더
    this.jolt(1);
    const progress = { t: 0 };
    this.tweens.add({
      targets: progress, t: 1, duration: 2600, delay: 200, // ART_DIRECTION 제안 2~3초
      onUpdate: () => { this.speed = Math.sin(progress.t * Math.PI) * 9; },
      onComplete: () => {
        this.speed = 0;
        this.loco.y = ly;
        this.cars.forEach((c) => (c.y = ly));
        this.jolt(-1);
        this.steamBurst(lx + 130, ly + 140, 12);
        const sparks = this.add.particles(lx + 80, ly + l.railY - 2, 'px2', {
          speedX: { min: -80, max: -10 }, speedY: { min: -60, max: -10 }, gravityY: 200, lifespan: 400,
          tint: [0xffb347, 0xffe066, 0xffffff], blendMode: Phaser.BlendModes.ADD, emitting: false,
        }).setDepth(13);
        sparks.explode(18);
        this.time.delayedCall(600, () => sparks.destroy());
        this.bridge.onTravel(false);
      },
    });
  }

  // ───────── 정답 효과 + 카메라 ─────────

  private worldX(s: Seat): number {
    return this.origin.x + this.bridge.layout.carX[s.car]! + s.localX;
  }

  private gainEffect(id: string, s: Seat, delta: number, newLevel: number | null): void {
    const l = this.bridge.layout;
    const now = this.time.now;
    s.focusUntil = now + (newLevel ? 3200 : FOCUS_MS);
    s.cheerUntil = now + (newLevel ? 2600 : 1600);
    this.tweens.add({ targets: s.hop, v: -8, duration: 130, yoyo: true, repeat: 1, ease: 'Quad.Out' });
    const x = this.worldX(s);
    const y = this.origin.y + l.windowY - 2;
    const text = this.add.text(x, y, `+${delta} EXP`, { fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#fff36b', stroke: PAL.outline, strokeThickness: 3 }).setOrigin(0.5, 1).setDepth(50);
    this.tweens.add({ targets: text, y: y - 20, duration: 900, ease: 'Stepped', easeParams: [10] });
    this.tweens.add({ targets: text, alpha: 0, delay: 1100, duration: 400, onComplete: () => text.destroy() });
    this.burst(x, this.origin.y + l.windowY + l.windowH - 20, newLevel ? 20 : 8);
    if (newLevel) this.levelUp(x, newLevel);
    if (this.cameraMode === 'focus') this.focusCar(s.car, id);
  }

  private levelUp(x: number, level: number): void {
    const l = this.bridge.layout;
    const bottom = this.origin.y + l.windowY + l.windowH;
    const pillar = this.add.image(x, bottom, 'pillar').setOrigin(0.5, 1).setDepth(49).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.tweens.add({ targets: pillar, alpha: 1, duration: 260, ease: 'Stepped', easeParams: [4], yoyo: true, hold: 900, onComplete: () => pillar.destroy() });
    const by = this.origin.y + l.windowY - 28;
    const banner = this.add.container(x, by + 8).setDepth(52).setAlpha(0);
    banner.add(this.add.image(0, 0, 'banner'));
    banner.add(this.add.text(0, 0, `Lv.${level} UP!`, { fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#5a2a00' }).setOrigin(0.5));
    this.tweens.add({ targets: banner, y: by, alpha: 1, duration: 240, ease: 'Stepped', easeParams: [4] });
    this.tweens.add({ targets: banner, alpha: 0, delay: 1700, duration: 300, onComplete: () => banner.destroy() });
  }

  private burst(x: number, y: number, count: number): void {
    const e = this.add.particles(x, y, 'px2', {
      speed: { min: 40, max: 100 }, angle: { min: 200, max: 340 }, gravityY: 140, lifespan: 800,
      tint: [0xfff36b, 0xffffff, 0xffb703, 0x9fe8ff], blendMode: Phaser.BlendModes.ADD, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(53);
    e.explode(count);
    this.time.delayedCall(1000, () => e.destroy());
  }

  /** 정답자가 탄 객차를 정수 2배로 확대 (중간 배율 없이 즉시 전환 + 짧은 플래시) */
  private focusCar(car: number, id: string): void {
    const l = this.bridge.layout;
    const cam = this.cameras.main;
    const cx = this.origin.x + l.carX[car]! + l.carW / 2;
    const cy = this.origin.y + (l.carTop + l.railY) / 2 - 10;
    // 깜빡이는 효과는 쓰지 않는다(UI_UX 접근성 제안). 중간 배율 없이 바로 전환
    cam.setZoom(2);
    cam.centerOn(Math.round(cx), Math.round(cy));
    const ids = [...this.seats.entries()].filter(([, s]) => s.car === car && this.time.now < s.focusUntil).map(([k]) => k);
    this.bridge.onFocus({ car, ids: ids.length ? ids : [id] });
    this.focusTimer?.remove();
    this.focusTimer = this.time.delayedCall(FOCUS_MS, () => this.endFocus());
  }

  private endFocus(): void {
    this.focusTimer?.remove();
    this.focusTimer = null;
    const cam = this.cameras.main;
    if (cam.zoom !== 1) {
      cam.setZoom(1);
      cam.centerOn(480, 270);
    }
    this.bridge.onFocus(null);
  }
}
