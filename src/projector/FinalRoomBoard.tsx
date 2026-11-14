/**
 * STAGE 3 · ROOM 3 「마지막 약속」 — 소망호 이중 보안 해킹 화면, 승인 v4 그림 적용 (2026-11-12).
 *
 * 공개 화면(프로젝터)·운영자 화면 공용. 승인 시안 3장과 짝을 이루는 세 단계를 공개 상태(room.phase)로 고른다.
 *  - waiting  (room3-arrival-matrix-v4):  미션 안내 · 「운영자 시작 대기」 — 챕터 3 장애물 단계
 *  - active   (room3-hacking-matrix-v4):  지금 회로의 단서 · 암호 인증 칸 · 키패드 · 힌트 요청
 *  - restored (room3-complete-matrix-v4): SYSTEM RESTORED · 8 / 8 복구 → (기존 흐름) 초대장
 *
 * - 그림: public/assets/stage3/room3/v1/ 개별 PNG (room3Assets). 시안 PNG는 배치 참고용으로만 썼다.
 *   제목·단서·노드 글자·입력 숫자·진행도·길은 모두 앱이 상태로 그린다 (그림에 글자·정답 없음).
 * - 배치: 1920 × 1080 기준 좌표(room3Layout) → px()로 화면 크기에 맞춰 함께 줄어든다. 매트릭스 겹층은 같은 좌표의 SVG.
 * - 프로젝터는 읽기 전용: entry·onStart·onHintRequest가 없으면 칸·키패드·버튼은 그림일 뿐 누를 수 없다.
 *   운영자 패널만 이것들을 넘겨 실제 조작(기존 운영자 권한 명령)에 연결한다. 입력 중인 숫자는 운영자 화면에만 있다.
 * - 정답 코드는 공개 상태에 없으므로 이 화면도 모른다. 문구는 「점수」만 쓴다 (EXP라고 쓰지 않음).
 */
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { Cell, PublicFinalCircuit, PublicFinalRoom } from '../game/finalRoom';
import type { CodeEntry } from './room3CodeEntry';
import { nodeArt, ROOM3_ASSETS } from './room3Assets';
import {
  barText, BRIEFING, type Box, cellCenter, circuitHeading, fitFontSize, junctions, KEYPAD, keyBox, nodeSkin, px, REF_H, REF_W,
  ROOM3_ART, ROOM3_COLORS as COL, ROOM3_TEXT, routeSegments, slotBox, type TextBlock,
} from './room3Layout';

interface Props {
  room: PublicFinalRoom;
  /** 참가자 id → 화면 이름 (힌트 기부자 표시). 없으면 id 그대로 */
  names?: Record<string, string>;
  /** 운영자만: 네 자리 입력 (없으면 칸·키패드는 읽기 전용 그림) */
  entry?: CodeEntry;
  /** 운영자만: 대기 화면의 시작 버튼 (= 기존 「다음 단계」) */
  onStart?: () => void;
  /** 운영자만: 힌트 요청 막대 → 운영자 패널의 힌트 기부 선택으로 */
  onHintRequest?: () => void;
  /** 운영자만: 보내는 중 (시작·힌트 버튼 잠금) */
  busy?: boolean;
  /**
   * 해결 뒤 초대장을 이 화면 위에 띄울지 (기본 true = 운영자 화면). 프로젝터는 false:
   * 수리 완료 → 자동 출발 → 종착역 도착 뒤에 FinalStageScreen이 같은 초대장을 띄운다 (2026-11-12 사용자 결정).
   */
  showInvitation?: boolean;
  /** 공개 화면: 운영자가 입력 중인 숫자 (같은 브라우저 실시간, liveCodeEntry). 운영자 화면은 entry를 쓴다 */
  liveDigits?: string;
}

/** 노드 한 개가 켜지는 데 걸리는 시간과, 다음 노드까지의 간격 */
export const NODE_ACTIVATE_MS = 520;
export const NODE_STAGGER_MS = 260;
/** 회로 하나의 노드 4개가 모두 켜지기까지 */
const CIRCUIT_FX_MS = NODE_STAGGER_MS * 3 + NODE_ACTIVATE_MS;
/** 마지막 회로 복구 → 초대장이 나오기까지 (노드 연출 + 복구 화면을 잠시 보여 줌) */
const RESTORE_MS = CIRCUIT_FX_MS + 3000;
/** 2진수 줄 높이 (1920 기준) — 긴 힌트가 늘어도 2진수는 크게 */
const ENCODED_H = 62;

/** 1920 좌표 상자 → 절대 위치 스타일 */
const at = (bx: Box): CSSProperties => ({ left: px(bx.x), top: px(bx.y), width: px(bx.w), height: px(bx.h) });
const fs = (v: number) => px(v); // 글자 크기 (1920 기준 px)

export function FinalRoomBoard({ room, names, entry, onStart, onHintRequest, busy, showInvitation = true, liveDigits = '' }: Props) {
  const solvedFx = useJustBecameTrue(room.solved, RESTORE_MS + 1200);
  const fx = useCircuitFx(room.circuits);
  return (
    <div className={`r3-screen phase-${room.phase}${entry ? ' operable' : ''}`} aria-label={`ROOM 3 ${room.title}`}>
      <img className="r3-art" src={ROOM3_ASSETS.background} alt="" style={at(ROOM3_ART.background)} />
      <img className="r3-art" src={ROOM3_ASSETS.title} alt="" style={at(ROOM3_ART.title)} />
      <img className="r3-art" src={ROOM3_ASSETS.matrixPanel} alt="" style={at(ROOM3_ART.matrixPanel)} />
      <img className="r3-art" src={ROOM3_ASSETS.lattice} alt="" style={at(ROOM3_ART.lattice)} />
      <img className="r3-art" src={ROOM3_ASSETS.briefing} alt="" style={at(ROOM3_ART.briefing)} />
      <header className="r3-title" style={at(ROOM3_ART.title)}>
        <span className="r3-title-sub" style={{ fontSize: fs(24) }}>SOMANG EXPRESS · DUAL SECURITY HACKING</span>
        <span className="r3-title-main" style={{ fontSize: fs(36) }}>ROOM 3 · 소망호 이중 보안 해킹</span>
      </header>
      <Matrix room={room} fx={fx} />
      <section className="r3-brief" style={at(ROOM3_ART.briefing)} aria-live="polite">
        {room.phase === 'waiting' && <Waiting room={room} onStart={onStart} busy={busy} />}
        {room.phase === 'active' && <Active room={room} names={names} entry={entry} onHintRequest={onHintRequest} busy={busy} liveDigits={liveDigits} />}
        {room.phase === 'restored' && <Restored room={room} />}
      </section>
      {showInvitation && room.solved && room.invitation && <FinalInvitation room={room} animating={solvedFx} />}
    </div>
  );
}

// ───────────────────────── 왼쪽: 보안 회로 매트릭스 (SVG, 1920 좌표) ─────────────────────────

const pt = (cell: Cell) => { const c = cellCenter(cell); return `${c.x},${c.y}`; };

function Matrix({ room, fx }: { room: PublicFinalRoom; fx: Record<string, boolean> }) {
  const { grid } = room;
  const color = (id: string) => (id === 'b' ? COL.b : COL.a);
  const segs = routeSegments(room);
  const inC = cellCenter(grid.input);
  const outC = cellCenter(grid.output);
  const started = room.phase !== 'waiting';
  const restoredCount = (id: string) => !!room.circuits.find((c) => c.id === id)?.restored;
  return (
    <svg className="r3-matrix" viewBox={`0 0 ${REF_W} ${REF_H}`} preserveAspectRatio="none" aria-label="보안 회로 매트릭스">
      <text className="r3-t bold" x={ROOM3_TEXT.matrixTitle.x} y={ROOM3_TEXT.matrixTitle.y} fontSize={36} textAnchor="middle" dominantBaseline="middle" fill={COL.text}>보안 회로 매트릭스</text>
      <text className="r3-t bold" x={ROOM3_TEXT.inputLabel.x} y={ROOM3_TEXT.inputLabel.y} fontSize={26} textAnchor="middle" dominantBaseline="middle" fill={COL.label}>입력</text>
      <text className="r3-t bold" x={ROOM3_TEXT.outputLabel.x} y={ROOM3_TEXT.outputLabel.y} fontSize={26} textAnchor="middle" dominantBaseline="middle" fill={COL.label}>출력</text>
      {/* 입력선: 시작 뒤 (회로 A 색) · 출력선: 모두 복구 뒤 (회로 B 색) */}
      {started && <Wire x1={ROOM3_TEXT.inputLine.x1} x2={ROOM3_TEXT.inputLine.x2} y={inC.y} color={COL.a} />}
      {room.solved && <Wire x1={ROOM3_TEXT.outputLine.x1} x2={ROOM3_TEXT.outputLine.x2} y={outC.y} color={COL.b} />}
      {/* 복구된 회로의 구간만 밝힌다 */}
      {segs.map((s) => restoredCount(s.circuit) && (
        <g key={s.circuit} className={`r3-path${fx[s.circuit] ? ' activating' : ''}`} style={{ '--r3-delay': `${CIRCUIT_FX_MS - NODE_ACTIVATE_MS}ms` } as CSSProperties}>
          <polyline points={s.cells.map(pt).join(' ')} fill="none" stroke="#08121c" strokeWidth={17} strokeLinejoin="miter" />
          <polyline points={s.cells.map(pt).join(' ')} fill="none" stroke={color(s.circuit)} strokeWidth={9} strokeLinejoin="miter" />
        </g>
      ))}
      {junctions(room).map(({ cell, lit }) => {
        const c = cellCenter(cell); const n = lit ? 14 : 12;
        return <rect key={`j${cell}`} x={c.x - n / 2} y={c.y - n / 2} width={n} height={n} fill={lit ? COL.junctionLit : COL.junctionIdle} />;
      })}
      {grid.disabled.map((cell) => {
        const c = cellCenter(cell);
        return (
          <g key={`x${cell}`} className="r3-off">
            <rect x={c.x - 17} y={c.y - 17} width={34} height={34} fill="#4a2731" />
            <path d={`M${c.x - 7} ${c.y - 7}L${c.x + 7} ${c.y + 7}M${c.x + 7} ${c.y - 7}L${c.x - 7} ${c.y + 7}`} stroke="#ef9a8e" strokeWidth={4} />
          </g>
        );
      })}
      <Port cell={grid.input} kind="in" />
      <Port cell={grid.output} kind="out" />
      {room.circuits.map((c) => {
        const skin = nodeSkin(room.phase, c);
        const state = !c.restored ? 'locked' : fx[c.id] ? 'activating' : 'restored';
        return c.nodes.map((cell, i) => {
          const p = cellCenter(cell);
          return (
            <g key={`${c.id}${i}`} className={`r3-node ${c.id} ${state} ${skin}`} data-state={state.toUpperCase()}
              style={{ '--r3-delay': `${i * NODE_STAGGER_MS}ms`, '--r3-node-ms': `${NODE_ACTIVATE_MS}ms` } as CSSProperties}>
              <image href={nodeArt(c.id, skin)} x={p.x - 34} y={p.y - 34} width={68} height={68} />
              <text className="r3-t bold" x={p.x} y={p.y + 1} fontSize={34} textAnchor="middle" dominantBaseline="middle"
                fill={skin === 'lit' ? '#ffffff' : c.id === 'b' ? '#b9a3e6' : '#8fd6cc'}>{c.label}</text>
            </g>
          );
        });
      })}
      {room.circuits.map((c, i) => {
        const bx = ROOM3_TEXT.bars[i]; if (!bx) return null;
        const t = barText(room, c);
        const line = t.state === 'fail' ? COL.fail : t.state === 'locked' ? COL.dim : color(c.id);
        return (
          <g key={`bar${c.id}`} className={`r3-bar ${t.state}`}>
            <rect x={bx.x} y={bx.y} width={bx.w} height={bx.h} fill="rgba(8, 20, 32, 0.72)" />
            <rect x={bx.x} y={bx.y} width={bx.w} height={3} fill={line} />
            <text className="r3-t bold" x={bx.x + 26} y={bx.y + bx.h / 2 + 1} fontSize={28} dominantBaseline="middle" fill={color(c.id)}>{c.label}</text>
            <text className="r3-t bold" x={bx.x + 156} y={bx.y + bx.h / 2 + 1} fontSize={23} textAnchor="middle" dominantBaseline="middle"
              fill={t.state === 'fail' ? COL.fail : COL.text}>{t.count}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Wire({ x1, x2, y, color }: { x1: number; x2: number; y: number; color: string }) {
  return (
    <g>
      <line x1={x1} x2={x2} y1={y} y2={y} stroke="#08121c" strokeWidth={15} />
      <line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth={8} />
    </g>
  );
}

function Port({ cell, kind }: { cell: Cell; kind: 'in' | 'out' }) {
  const c = cellCenter(cell);
  return (
    <g className={`r3-port ${kind}`}>
      <rect x={c.x - 20} y={c.y - 20} width={40} height={40} fill="#3a2d1f" stroke={COL.port} strokeWidth={4} />
      {kind === 'in'
        ? <path d={`M${c.x - 6} ${c.y - 9}L${c.x + 9} ${c.y}L${c.x - 6} ${c.y + 9}Z`} fill={COL.port} />
        : <path d={`M${c.x} ${c.y - 10}L${c.x + 10} ${c.y}L${c.x} ${c.y + 10}L${c.x - 10} ${c.y}Z`} fill={COL.port} />}
    </g>
  );
}

// ───────────────────────── 오른쪽: 브리핑 판 (HTML, 판 안 상대 좌표) ─────────────────────────

/** 1920 좌표 상자 → 브리핑 판 안 절대 위치 */
const inBrief = (bx: Box): CSSProperties => at({ ...bx, x: bx.x - ROOM3_ART.briefing.x, y: bx.y - ROOM3_ART.briefing.y });
const lineAt = (y: number, size: number): CSSProperties => ({ left: 0, right: 0, top: px(y - ROOM3_ART.briefing.y - size * 0.7), fontSize: fs(size) });

function Waiting({ room, onStart, busy }: { room: PublicFinalRoom; onStart?: () => void; busy?: boolean }) {
  const box = BRIEFING.storyBox;
  const size = fitFontSize([{ text: room.story }], box, [38, 36, 34, 32, 30, 28, 26, 24]);
  return (
    <>
      <h2 className="r3-line r3-heading" style={lineAt(BRIEFING.waitingHeading.y, 44)}>미션 안내</h2>
      <div className="r3-story" style={{ ...inBrief(box), fontSize: fs(size) }}><p>{room.story}</p></div>
      {onStart ? (
        <button type="button" className="r3-statusbox action" style={inBrief(BRIEFING.waitingBox)} disabled={busy} onClick={onStart}>
          <span style={{ fontSize: fs(24) }}>{busy ? '시작하는 중…' : 'ROOM 3 시작 ▶'}</span>
        </button>
      ) : (
        <div className="r3-statusbox" style={inBrief(BRIEFING.waitingBox)}><span style={{ fontSize: fs(24) }}>운영자 시작 대기</span></div>
      )}
    </>
  );
}

function Active({ room, names, entry, onHintRequest, busy, liveDigits = '' }: { room: PublicFinalRoom; names?: Record<string, string>; entry?: CodeEntry; onHintRequest?: () => void; busy?: boolean; liveDigits?: string }) {
  const c = room.circuits.find((x) => x.active) ?? null;
  const failed = !!c && room.last?.circuit === c.id && !room.last.ok;
  const shake = useFlashOnChange(failed ? room.last!.n : null, 700); // 훅은 아래 return보다 먼저
  if (!c) return null;
  const cColor = c.id === 'b' ? COL.b : COL.a;
  const bought = c.hints.filter((h) => h.text);
  // 단서 상자: (부제) · 2진수(고정 크기 한 줄) · 단서 · 산 힌트 — 단서·힌트는 모두 들어가는 가장 큰 글자 크기
  const top = (c.subtitle ? 26 : 0) + (c.encoded ? ENCODED_H : 0);
  const clueBox = { ...BRIEFING.clueBox, y: BRIEFING.clueBox.y + top, h: BRIEFING.clueBox.h - top };
  const hintLabel = (h: PublicFinalCircuit['hints'][number]) => `힌트 ${h.no} · ${(h.by ?? []).map((id) => names?.[id] ?? id).join('·')} 각 ${h.cost ?? room.hintCost}점 `;
  const blocks: TextBlock[] = [
    ...(c.clues ?? []).map((text) => ({ text: `▪ ${text}`, indent: 28 })),
    ...bought.map((h) => ({ text: `${hintLabel(h)}${h.text}`, indent: 12 })),
  ];
  const size = fitFontSize(blocks, clueBox, [28, 26, 24, 22, 20, 19, 18, 17, 16]);
  const status = busy ? '확인 중…' : failed ? '인증 실패' : '입력 대기';
  // 입력 위치 표시: 운영자는 자기 입력, 공개 화면은 실시간으로 받은 입력 기준
  const typed = entry ? entry.digits : liveDigits;
  const focusIndex = typed.length < 4 ? typed.length : -1;
  return (
    <>
      <h2 className="r3-line r3-heading" style={{ ...lineAt(BRIEFING.heading.y, 36), color: cColor }}>{circuitHeading(c)}</h2>
      {c.subtitle && <p className="r3-line r3-subtitle" style={lineAt(BRIEFING.heading.y + 34, 17)}>{c.subtitle}</p>}
      {c.encoded && (
        <p className="r3-encoded" style={{ ...inBrief({ ...BRIEFING.clueBox, y: clueBox.y - ENCODED_H, h: ENCODED_H }), fontSize: fs(44), color: COL.b }}>
          {c.encoded.map((e, i) => <span key={i}>{e}<sub>2</sub></span>)}
        </p>
      )}
      <div className="r3-clues" style={{ ...inBrief(clueBox), fontSize: fs(size) }}>
        <ul className={`r3-clue-list ${c.id}`}>{(c.clues ?? []).map((t, i) => <li key={i}>{t}</li>)}</ul>
        {bought.map((h) => (
          <p key={h.no} className="r3-hint"><b>{hintLabel(h)}</b>{h.text}</p>
        ))}
      </div>
      <div className="r3-divider" style={inBrief({ x: BRIEFING.divider.x1, y: BRIEFING.divider.y, w: BRIEFING.divider.x2 - BRIEFING.divider.x1, h: 2 })} />
      <span className="r3-auth-label" style={{ ...inBrief({ x: BRIEFING.authLabel.x, y: BRIEFING.authLabel.y - 16, w: 300, h: 32 }), fontSize: fs(24) }}>암호 인증</span>
      <span className={`r3-auth-status${failed && !busy ? ' fail' : ''}${shake ? ' shake' : ''}`} role="status"
        style={{ ...inBrief({ x: BRIEFING.authStatus.x - 300, y: BRIEFING.authStatus.y - 16, w: 300, h: 32 }), fontSize: fs(22) }}>{status}</span>
      <div className={`r3-pad${entry ? ' live' : ''}${entry?.disabled ? ' disabled' : ''}`} {...(entry
        ? { tabIndex: 0, onKeyDown: entry.onKeyDown, role: 'group', 'aria-label': `회로 ${c.label} 네 자리 코드 입력 (숫자 키, Backspace, Enter)` }
        : { 'aria-hidden': true })}>
        {[0, 1, 2, 3].map((i) => {
          const d = entry ? entry.digits[i] : liveDigits[i];
          return (
            <div key={i} className={`r3-slot${i === focusIndex ? ' focus' : ''}${d ? ' filled' : ''}`}
              style={{ ...inBrief(slotBox(i)), backgroundImage: `url(${i === focusIndex ? ROOM3_ASSETS.slot.focus : ROOM3_ASSETS.slot.idle})`, fontSize: fs(30) }}>
              {d ?? '—'}
            </div>
          );
        })}
        {KEYPAD.map((k) => {
          const style: CSSProperties = { ...inBrief(keyBox(k.col, k.row)), backgroundImage: `url(${k.key === 'confirm' ? ROOM3_ASSETS.key.confirm : ROOM3_ASSETS.key.standard})`, fontSize: fs(24) };
          const label = k.key === 'back' ? <BackIcon /> : k.key === 'confirm' ? '확인' : k.key;
          const cls = `r3-key${k.key === 'confirm' ? ' confirm' : ''}`;
          if (!entry) return <div key={k.key} className={cls} style={style}>{label}</div>;
          const off = entry.disabled || (k.key === 'confirm' && entry.digits.length !== entry.length)
            || (/^[0-9]$/.test(k.key) && entry.digits.length >= entry.length) || (k.key === 'back' && !entry.digits);
          return (
            <button key={k.key} type="button" className={cls} style={style} disabled={off} aria-label={k.key === 'back' ? '한 자리 지우기' : k.key === 'confirm' ? '인증 확인' : k.key}
              onClick={() => entry.press(k.key)}>{label}</button>
          );
        })}
      </div>
      <HintBar c={c} style={inBrief(BRIEFING.hintBar)} onClick={onHintRequest} busy={busy} />
    </>
  );
}

function HintBar({ c, style, onClick, busy }: { c: PublicFinalCircuit; style: CSSProperties; onClick?: () => void; busy?: boolean }) {
  const n = c.hints.filter((h) => h.text).length;
  const all = n >= c.hints.length;
  if (c.hints.length === 0) return null;
  const text = all ? `힌트 모두 공개 (${n}/${c.hints.length})` : n ? `힌트 요청 (${n}/${c.hints.length} 공개)` : '힌트 요청';
  return onClick
    ? <button type="button" className="r3-hintbar" style={{ ...style, fontSize: fs(24) }} disabled={busy || all} onClick={onClick}>{text}</button>
    : <div className="r3-hintbar" style={{ ...style, fontSize: fs(24) }}>{text}</div>;
}

function Restored({ room }: { room: PublicFinalRoom }) {
  const L = BRIEFING.restoredLines;
  const total = room.circuits.reduce((n, c) => n + c.nodes.length, 0);
  const done = room.circuits.reduce((n, c) => n + (c.restored ? c.nodes.length : 0), 0);
  const msg = room.restoredText ?? '';
  const size = fitFontSize([{ text: msg }], L.message, [34, 32, 30, 28, 26, 24, 22]);
  return (
    <>
      <h2 className="r3-line r3-heading" style={{ ...lineAt(L.title, 34), color: COL.a }}>SYSTEM RESTORED</h2>
      <p className="r3-line r3-big" style={lineAt(L.done, 46)}>제어 시스템 복구 완료</p>
      <p className="r3-line r3-mid" style={lineAt(L.count, 36)}>보안 회로 {done} / {total} 복구</p>
      {msg && <div className="r3-story" style={{ ...inBrief(L.message), fontSize: fs(size) }}><p>{msg}</p></div>}
      <div className="r3-statusbox done" style={inBrief(BRIEFING.restoredBox)}><span style={{ fontSize: fs(24) }}>출발 준비 완료</span></div>
    </>
  );
}

function BackIcon() {
  return (
    <svg className="r3-back-icon" viewBox="0 0 24 16" aria-hidden>
      <path d="M7 1h15v14H7L1 8z" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M11 5l6 6M17 5l-6 6" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}

// ───────────────────────── 초대장 (기존 완료 흐름 그대로) ─────────────────────────

/** 초대장 (기존 문구·공개 조건 그대로). delayMs 동안 숨겼다가 떠오른다 (animating일 때) */
export function FinalInvitation({ room, animating, delayMs = RESTORE_MS }: { room: PublicFinalRoom; animating: boolean; delayMs?: number }) {
  return <InvitationCard invitation={room.invitation!} animating={animating} delayMs={delayMs} />;
}

/**
 * 마지막 교제 초대장 프레임 (종이 카드·색종이·떠오름 효과).
 * @param variant plaza: 광장 위쪽 현수막 자리에 작게, 어두운 막 없이 (캐릭터·단체 사진이 가려지지 않게)
 */
export function InvitationCard({ invitation: inv, animating, delayMs = RESTORE_MS, variant = 'full' }: {
  invitation: NonNullable<PublicFinalRoom['invitation']>; animating: boolean; delayMs?: number; variant?: 'full' | 'plaza' | 'terminal';
}) {
  return (
    <div className={`fr-invite${variant === 'full' ? '' : ` ${variant}`}${animating ? ' animating' : ''}`} role="status" style={{ '--fr-door-ms': `${delayMs}ms` } as CSSProperties}>
      <div className="fr-confetti" aria-hidden>{Array.from({ length: 24 }, (_, i) => <span key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.15}s` }} />)}</div>
      <div className="fr-invite-card">
        {variant === 'terminal' ? (
          <div className="fr-terminal-copy">
            <p className="fr-terminal-brand">PATIENCE OF HOPE</p>
            <h2>마지막 종착역</h2>
            <p className="fr-terminal-arrival"><strong>소망호가 마지막 종착역에 도착했습니다!</strong></p>
            <p>함께 웃고, 함께 기도하며<br />소중한 추억을 만들어 온 우리.</p>
            <p>그동안 함께했던 모든 순간이<br />하나의 아름다운 여정이 되었습니다.</p>
            <p>하지만 우리의 이야기는<br />여기서 끝나지 않습니다.</p>
            <p className="fr-terminal-date"><strong>11월 21일, 우리 모두 함께!</strong></p>
            <p>우리의 마지막 추억도 함께 만들어 주세요.</p>
            <p className="fr-terminal-date"><strong>11월 21일, 소망부 마지막 교제에서 만나요!</strong></p>
            <p className="fr-terminal-signature"><em>With Love, 소망부</em></p>
          </div>
        ) : <>
          <h2>{inv.title}</h2>
          <p className="fr-invite-msg">{inv.message.split('\n').map((line, i) => <span key={i}>{line}<br /></span>)}</p>
          <p className="fr-invite-call">{inv.call}</p>
        </>}
      </div>
    </div>
  );
}

// ───────────────────────── 연출 도우미 ─────────────────────────

/**
 * 회로별로 "방금(실시간으로) 복구됐는가" — 그동안 노드가 ACTIVATING. 처음 연 화면·재접속에서는 모두 false.
 * 회로마다 따로 타이머를 둔다 (다른 회로가 바뀌어도 앞 회로의 연출 끝내기가 취소되지 않게). 화면을 닫을 때만 모두 정리.
 */
function useCircuitFx(circuits: PublicFinalCircuit[]): Record<string, boolean> {
  const prev = useRef<Record<string, boolean> | null>(null);
  const timers = useRef<Record<string, number>>({});
  const [fx, setFx] = useState<Record<string, boolean>>({});
  const key = circuits.map((c) => `${c.id}:${c.restored ? 1 : 0}`).join(',');
  useEffect(() => {
    const was = prev.current;
    prev.current = Object.fromEntries(circuits.map((c) => [c.id, c.restored]));
    if (!was) return;
    for (const c of circuits) {
      if (!(c.restored && was[c.id] === false)) continue;
      setFx((f) => ({ ...f, [c.id]: true }));
      window.clearTimeout(timers.current[c.id]);
      timers.current[c.id] = window.setTimeout(() => setFx((f) => ({ ...f, [c.id]: false })), CIRCUIT_FX_MS + 60);
    }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { for (const t of Object.values(timers.current)) window.clearTimeout(t); }, []);
  return fx;
}

/** 값이 (처음 본 뒤) 새로 바뀌면 ms 동안 true — 오답 흔들림 (재접속 때는 연출 없음) */
function useFlashOnChange(value: number | null, ms: number): boolean {
  const prev = useRef<number | null | undefined>(undefined);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = value;
    if (was !== undefined && value !== null && value !== was) {
      setOn(true);
      const t = window.setTimeout(() => setOn(false), ms);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [value, ms]);
  return on;
}

function useJustBecameTrue(value: boolean, ms: number): boolean {
  const prev = useRef<boolean | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const was = prev.current;
    prev.current = value;
    if (was === false && value) {
      setOn(true);
      const t = window.setTimeout(() => setOn(false), ms);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [value, ms]);
  return on;
}
