import { legacyLevel } from '../game/level';
/**
 * 디자인 시안 v2 전용 Phaser 씬 (기존 게임 BusScene은 그대로 두고 별도로 검증).
 * - 버스가 화면 중앙, 치비 캐릭터(32x40), 노랑·파랑 버스, 인원·층수별 레이아웃
 * - 정답자만 강조: 금색 테두리 + 나머지 승객 살짝 어둡게
 * - 상태 차이만 연출한다는 원칙은 기존 씬과 같다
 */
import Phaser from 'phaser';
import { drawWheelSheet } from '../art/bus';
import { type BusLayout, slotPosition } from '../art/busLayout';
import { drawBusShadowV2, drawBusV2, drawCloudEmblem, drawGlassV2, drawLevelBadge, drawSlotHighlight } from '../art/busV2';
import { CHIBI_EXPRESSIONS, CHIBI_H, CHIBI_W, createChibiSheet } from '../art/chibi';
import { PAL } from '../art/palette';
import { drawBanner, drawDot, drawLightPillar, drawPuff } from '../art/sprites';
import { createForestV2 } from '../art/themes/forestV2';
import type { StageTheme } from '../art/themes/types';
import { PixelBuffer } from '../art/pixelBuffer';
import type { PublicParticipant, PublicView } from '../game/publicView';
import { FONT } from '../shared/fonts';
import type { ViewSource } from '../shared/gameStore';
import type { CastMember } from './demoCast';

export type NameMode = 'always' | 'events' | 'none';
export const ROAD_BOTTOM = 434; // 바퀴 아래끝 기준선

/** 버스 왼쪽 위 화면 좌표 (React 오버레이에서도 같은 계산 사용) */
export function busOrigin(l: BusLayout): { x: number; y: number } {
  return { x: Math.round((960 - l.width) / 2), y: ROAD_BOTTOM - l.height };
}

export interface V2Api {
  setNameMode(mode: NameMode): void;
}

export interface V2Bridge {
  source: ViewSource;
  layout: BusLayout;
  cast: CastMember[];
  nameMode: NameMode;
  onTravel(moving: boolean): void;
  onReady?(api: V2Api): void;
}

interface Seat {
  sprite: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  badge: Phaser.GameObjects.Image;
  highlight: Phaser.GameObjects.Image;
  centerX: number;
  bottom: number;
  windowY: number;
  slotLeft: number;
  phase: number;
  hop: { v: number };
  nextBlink: number;
  blinkUntil: number;
  cheerUntil: number;
  focusUntil: number;
  name: string;
  level: number;
}

const FRAME = Object.fromEntries(CHIBI_EXPRESSIONS.map((e, i) => [e, i])) as Record<(typeof CHIBI_EXPRESSIONS)[number], number>;
let forestTheme: StageTheme | null = null;

export class SceneV2 extends Phaser.Scene {
  private view!: PublicView;
  private seats = new Map<string, Seat>();
  private bus!: Phaser.GameObjects.Container;
  private wheels: Phaser.GameObjects.Image[] = [];
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = [];
  private emitters: { emitter: Phaser.GameObjects.Particles.ParticleEmitter; drift: number }[] = [];
  private exhaust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speed = 0;
  private wheelDist = 0;
  private origin = { x: 0, y: 0 };
  private nameMode: NameMode;
  private cleanups: (() => void)[] = [];

  constructor(private readonly bridge: V2Bridge) {
    super('v2');
    this.nameMode = bridge.nameMode;
  }

  create(): void {
    const l = this.bridge.layout;
    this.origin = busOrigin(l);
    this.makeTextures();
    this.makeBackground();
    this.makeBus();
    this.view = this.bridge.source.getView();
    this.view.participants.forEach((p) => this.syncSeat(p, undefined));
    this.applyNameMode();
    this.cleanups.push(this.bridge.source.subscribe(() => this.onView(this.bridge.source.getView())));
    const cleanup = () => this.cleanups.splice(0).forEach((fn) => fn());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    this.bridge.onReady?.({ setNameMode: (m) => { this.nameMode = m; this.applyNameMode(); } });
  }

  update(time: number, delta: number): void {
    const step = (this.speed * delta) / 16.67;
    if (step > 0) {
      this.layers.forEach((l) => (l.sprite.tilePositionX += step * l.factor));
      this.emitters.forEach(({ emitter, drift }) => emitter.forEachAlive((p) => { p.x -= step * drift; }, this));
      this.wheelDist += step;
      const f = Math.floor(this.wheelDist / 5.6) % 4;
      this.wheels.forEach((w) => w.setFrame(f));
      this.bus.y = this.origin.y + (this.speed > 1 && Math.floor(time / 110) % 2 ? -1 : 0);
    }
    this.exhaust.emitting = this.speed > 0.5;
    const anyFocus = [...this.seats.values()].some((s) => time < s.focusUntil);
    for (const s of this.seats.values()) {
      if (!s.sprite.visible) continue;
      if (time > s.nextBlink) { s.blinkUntil = time + 130; s.nextBlink = time + 2200 + Math.random() * 3800; }
      const frame = time < s.cheerUntil ? (s.focusUntil - time > 1800 ? FRAME.cheer : FRAME.happy) : time < s.blinkUntil ? FRAME.blink : FRAME.normal;
      s.sprite.setFrame(frame);
      s.sprite.y = s.bottom + Math.round(s.hop.v) + (Math.sin(time / 650 + s.phase) > 0.7 ? 1 : 0);
      const focused = time < s.focusUntil;
      s.sprite.setTint(anyFocus && !focused ? 0x8a90a8 : 0xffffff);
      s.highlight.setVisible(focused && (time > s.focusUntil - 2200 || Math.floor(time / 120) % 2 === 0));
    }
  }

  // ───────── 구성 ─────────

  private sheet(key: string, canvas: HTMLCanvasElement, fw: number, fh: number, n: number): void {
    if (this.textures.exists(key)) return;
    const tex = this.textures.addCanvas(key, canvas)!;
    for (let i = 0; i < n; i++) tex.add(i, 0, i * fw, 0, fw, fh);
  }

  private makeTextures(): void {
    const l = this.bridge.layout;
    const add = (key: string, buf: PixelBuffer) => { if (!this.textures.exists(key)) this.textures.addCanvas(key, buf.toCanvas()); };
    add('v2-bus', drawBusV2(l));
    add('v2-glass', drawGlassV2(l));
    add('v2-shadow', drawBusShadowV2(l));
    add('v2-hl', drawSlotHighlight(l));
    add('v2-emblem', drawCloudEmblem());
    add('pillar', drawLightPillar());
    add('banner', drawBanner());
    add('puff', drawPuff());
    add('px1', drawDot(1));
    add('px2', drawDot(2));
    const arrow = new PixelBuffer(7, 8);
    arrow.rect(3, 0, 3, 7, '#ffe066'); arrow.rect(2, 1, 4, 1, '#ffe066'); arrow.rect(1, 2, 5, 2, '#ffe066'); arrow.rect(0, 3, 6, 3, '#ffb703'); arrow.rect(2, 4, 4, 7, '#ffb703');
    arrow.outline(PAL.outline);
    add('arrow', arrow);
    const wr = l.wheelR;
    this.sheet('v2-wheel', drawWheelSheet(wr).toCanvas(), wr * 2 + 3, wr * 2 + 3, 4);
    for (const c of this.bridge.cast) this.sheet(`chibi-${c.id}`, createChibiSheet(c.chibi), CHIBI_W, CHIBI_H, CHIBI_EXPRESSIONS.length);
  }

  private makeBackground(): void {
    forestTheme ??= createForestV2();
    const t = forestTheme;
    const key = (n: string, c: HTMLCanvasElement) => { const k = `v2-forest-${n}`; if (!this.textures.exists(k)) this.textures.addCanvas(k, c); return k; };
    this.add.image(0, 0, key('sky', t.sky)).setOrigin(0).setDepth(0);
    this.layers = t.layers.map((layer, i) => ({
      factor: layer.factor,
      sprite: this.add.tileSprite(0, layer.y, 960, layer.canvas.height, key(`l${i}`, layer.canvas)).setOrigin(0).setDepth(layer.front ? 20 : 1 + i * 0.01),
    }));
    if (t.rays) {
      const rays = this.add.image(0, 0, key('rays', t.rays)).setOrigin(0).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: rays, alpha: { from: 1, to: 0.6 }, duration: 3200, yoyo: true, repeat: -1 });
    }
    this.emitters = t.particles.map((spec) => {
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

  private makeBus(): void {
    const l = this.bridge.layout;
    const { x, y } = this.origin;
    this.add.image(x - 20, y + l.wheelY + l.wheelR - 6, 'v2-shadow').setOrigin(0).setDepth(9);
    this.bus = this.add.container(x, y).setDepth(10);
    this.bus.add(this.add.image(0, 0, 'v2-bus').setOrigin(0));
    const sprites: Phaser.GameObjects.Image[] = [];
    const overlays: Phaser.GameObjects.GameObject[] = [];
    for (const c of this.bridge.cast) {
      const pos = slotPosition(l, c.seat);
      const slotLeft = pos.centerX - l.slotW / 2;
      const sprite = this.add.image(pos.centerX, pos.windowBottom, `chibi-${c.id}`, 0).setOrigin(0.5, 1).setVisible(false);
      const label = this.add.text(pos.centerX, pos.plateY + l.plateH / 2, c.name, {
        fontFamily: l.decks === 1 ? FONT.condensed : FONT.base, fontSize: '12px', color: '#ffffff',
      }).setOrigin(0.5, 0.5);
      const badge = this.add.image(slotLeft + 1, pos.windowY + 1, 'px1').setOrigin(0).setVisible(false);
      const highlight = this.add.image(slotLeft - 1, pos.windowY - 1, 'v2-hl').setOrigin(0).setVisible(false);
      sprites.push(sprite);
      overlays.push(label, badge, highlight);
      this.seats.set(c.id, {
        sprite, label, badge, highlight, centerX: pos.centerX, bottom: pos.windowBottom, windowY: pos.windowY, slotLeft,
        phase: Math.random() * 6, hop: { v: 0 }, nextBlink: Math.random() * 4000, blinkUntil: 0, cheerUntil: 0, focusUntil: 0,
        name: c.name, level: 1,
      });
    }
    this.bus.add(sprites);
    this.bus.add(this.add.image(0, 0, 'v2-glass').setOrigin(0));
    this.bus.add(overlays);
    const logoX = Math.round(l.width / 2) - 24;
    this.bus.add(this.add.text(logoX, l.logoY + l.logoH / 2 + 1, '소망부', {
      fontFamily: FONT.base, fontStyle: 'bold', fontSize: '24px', color: '#2a5bd7', stroke: '#ffffff', strokeThickness: 4,
    }).setOrigin(0.5, 0.5));
    this.bus.add(this.add.image(logoX + 52, l.logoY + 4, 'v2-emblem').setOrigin(0, 0));
    this.wheels = l.wheelXs.map((wx) => this.add.image(wx, l.wheelY, 'v2-wheel', 0));
    this.bus.add(this.wheels);
    this.exhaust = this.add.particles(x - 2, y + l.bodyBottom - 6, 'puff', {
      speedX: { min: -46, max: -22 }, speedY: { min: -14, max: -3 }, lifespan: 900, frequency: 110, alpha: { start: 0.75, end: 0 }, emitting: false,
    }).setDepth(9);
  }

  private applyNameMode(): void {
    for (const s of this.seats.values()) {
      const boarded = s.sprite.visible;
      s.label.setVisible(boarded && this.nameMode === 'always');
      s.badge.setVisible(boarded && this.nameMode !== 'none' && this.bridge.layout.decks === 1);
      const plateText = this.bridge.layout.decks === 2 ? `${s.name} Lv${s.level}` : s.name;
      s.label.setText(plateText);
    }
  }

  private badgeTexture(level: number): string {
    const key = `lv-${level}`;
    if (!this.textures.exists(key)) this.textures.addCanvas(key, drawLevelBadge(level).toCanvas());
    return key;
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
    s.level = legacyLevel(p.points);
    s.badge.setTexture(this.badgeTexture(legacyLevel(p.points)));
    s.label.setColor(p.correctThisQuestion ? '#ffe066' : '#ffffff');
    if (!before) { s.sprite.setVisible(p.boarded); return; }
    if (p.boarded && !before.boarded) { s.sprite.setVisible(true); s.hop.v = -18; this.tweens.add({ targets: s.hop, v: 0, duration: 420, ease: 'Bounce.Out' }); }
    const delta = p.points - before.points;
    if (delta > 0 && p.boarded) this.gainEffect(s, delta, legacyLevel(p.points) > legacyLevel(before.points) ? legacyLevel(p.points) : null);
  }

  private travel(): void {
    this.bridge.onTravel(true);
    const progress = { t: 0 };
    this.tweens.add({
      targets: progress, t: 1, duration: 3000,
      onUpdate: () => { this.speed = Math.sin(progress.t * Math.PI) * 9; },
      onComplete: () => {
        this.speed = 0;
        this.bus.y = this.origin.y;
        this.tweens.add({ targets: this.bus, x: this.origin.x + 2, duration: 90, yoyo: true, ease: 'Stepped' });
        this.bridge.onTravel(false);
      },
    });
  }

  // ───────── 효과 ─────────

  private gainEffect(s: Seat, delta: number, newLevel: number | null): void {
    const now = this.time.now;
    s.focusUntil = now + (newLevel ? 3200 : 2600);
    s.cheerUntil = now + (newLevel ? 2600 : 1600);
    this.tweens.add({ targets: s.hop, v: -8, duration: 130, yoyo: true, repeat: 1, ease: 'Quad.Out' });
    const x = this.origin.x + s.centerX;
    const y = this.origin.y + s.windowY - 2;
    const text = this.add.text(x, y, `+${delta} EXP`, {
      fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#fff36b', stroke: PAL.outline, strokeThickness: 3,
    }).setOrigin(0.5, 1).setDepth(50);
    this.tweens.add({ targets: text, y: y - 20, duration: 900, ease: 'Stepped', easeParams: [10] });
    this.tweens.add({ targets: text, alpha: 0, delay: 1100, duration: 400, onComplete: () => text.destroy() });
    this.burst(x, this.origin.y + s.bottom - 20, newLevel ? 20 : 8);
    if (newLevel) this.levelUp(s, newLevel);
  }

  private levelUp(s: Seat, level: number): void {
    const x = this.origin.x + s.centerX;
    const bottom = this.origin.y + s.bottom;
    const pillar = this.add.image(x, bottom, 'pillar').setOrigin(0.5, 1).setDepth(49).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    this.tweens.add({ targets: pillar, alpha: 1, duration: 260, ease: 'Stepped', easeParams: [4], yoyo: true, hold: 900, onComplete: () => pillar.destroy() });
    const by = this.origin.y + s.windowY - 28; // 배너는 이름표(React) 바로 아래
    const banner = this.add.container(x, by + 8).setDepth(52).setAlpha(0);
    banner.add(this.add.image(0, 0, 'banner'));
    banner.add(this.add.text(0, 0, `Lv.${level} UP!`, { fontFamily: FONT.base, fontStyle: 'bold', fontSize: '12px', color: '#5a2a00' }).setOrigin(0.5));
    this.tweens.add({ targets: banner, y: by, alpha: 1, duration: 240, ease: 'Stepped', easeParams: [4] });
    this.tweens.add({ targets: banner, alpha: 0, delay: 1700, duration: 300, onComplete: () => banner.destroy() });
    for (let i = 0; i < 4; i++) {
      const a = this.add.image(x - 18 + i * 12, bottom - 4, 'arrow').setDepth(51).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: a, y: bottom - 46 - (i % 2) * 10, alpha: 0, delay: i * 120, duration: 900, ease: 'Stepped', easeParams: [8], onComplete: () => a.destroy() });
    }
  }

  private burst(x: number, y: number, count: number): void {
    const e = this.add.particles(x, y, 'px2', {
      speed: { min: 40, max: 100 }, angle: { min: 200, max: 340 }, gravityY: 140, lifespan: 800,
      tint: [0xfff36b, 0xffffff, 0xffb703, 0x9fe8ff], blendMode: Phaser.BlendModes.ADD, alpha: { start: 1, end: 0 }, emitting: false,
    }).setDepth(53);
    e.explode(count);
    this.time.delayedCall(1000, () => e.destroy());
  }
}
