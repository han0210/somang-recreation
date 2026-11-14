/**
 * 운영자 FINAL STAGE · ROOM 3 「마지막 약속」 패널 + 엔딩 광장 패널.
 *
 * - ROOM 3 (SOMANG EXPRESS 이중 보안 해킹, 승인 v4 그림): 공개 화면과 같은 FinalRoomBoard를 보여 주고, 운영자 화면에서만
 *   그 안의 칸·키패드·버튼을 실제 조작에 연결한다 (프로젝터는 같은 그림을 읽기 전용으로 그린다).
 *   · 대기(챕터 3 장애물 단계): 「ROOM 3 시작 ▶」 = 기존 「다음 단계」(ESCAPE_ADVANCE)
 *   · 진행: 지금 열린 회로(A → B 순서)의 네 자리 코드 → ESCAPE_MECH { kind:'auth' }. 판정은 서버 엔진
 *   · 「힌트 요청」 → 아래 힌트 기부 선택으로 이동
 *   시간 제한·오답 감점 없음. 오답은 진행을 되돌리지 않는다.
 * - 선택 힌트: 운영자가 탑승한 참가자 2명(서로 다름, 점수 ≥ 힌트 점수)을 골라 확인하면 ESCAPE_DUO_HINT.
 *   두 사람 모두 차감이 가능할 때만 서버가 한 번에 차감하고 힌트를 공개한다 (일부만 차감 없음). 회로마다 최대 2개, 차례대로.
 * - 다 풀리면 초대장이 공개되고, 운영자가 「엔딩 광장으로」(ESCAPE_ADVANCE → 엔딩 단계)를 눌러야 광장으로 간다 (자동 이동 없음).
 * - 엔딩 광장: 참가자는 휴대폰으로 움직이고, 운영자는 관찰자(캐릭터 없음).
 *   단체 사진 카운트다운 시작 / 재개(ESCAPE_PHOTO), 그리고 「최종 순위 표시」 ON/OFF(ESCAPE_RANKING):
 *   순위는 엔딩 광장 위에 겹쳐 보일 뿐 장면이 바뀌지 않는다 (2026-11-10, 예전 FINISH_GAME 화면 전환 대체).
 */
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { duoHintCost, type FinalRoom, type PublicFinalRoom, validateFinalRoom } from '../game/finalRoom';
import type { PublicView } from '../game/publicView';
import type { GameCommand, GameContext, GameState } from '../game/types';
import { FinalRoomBoard } from '../projector/FinalRoomBoard';
import { AFTER_SOLVE, malfunctionTotalMs } from '../projector/finalJourney';
import { useCodeEntry } from '../projector/room3CodeEntry';
import { usePhotoPhase } from '../shared/photoPhase';
import { publishLiveEntry } from '../shared/liveCodeEntry';

type Send = (cmd: GameCommand, success?: string) => Promise<void>;

export function FinalRoomPanel({ room, view, state, ctx, send }: { room: FinalRoom; view: PublicFinalRoom; state: GameState; ctx: GameContext; send: Send }) {
  const es = state.escape;
  const [busy, setBusy] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  const [hintFlash, setHintFlash] = useState(0);
  const hintRef = useRef<HTMLDivElement>(null);
  const names = useMemo(() => Object.fromEntries(ctx.participants.map((p) => [p.id, p.displayName ?? p.name])), [ctx.participants]);
  const active = view.circuits.find((c) => c.active) ?? null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  // 네 자리 입력: 운영자 화면에만 있는 상태. 회로가 바뀌면 비운다
  const entry = useCodeEntry({
    disabled: busy || !active || view.phase !== 'active',
    resetKey: active?.id ?? '-',
    onSubmit: (code) => (active ? run({ type: 'ESCAPE_MECH', roomId: room.id, action: { kind: 'auth', circuit: active.id, code } }) : undefined),
  });
  // 초대장은 프로젝터와 같이 종착역 도착 뒤에만 (2026-11-14): 해결을 직접 본 순간(이 기기 시각) 또는 서버 기록 시각부터 AFTER_SOLVE.invitationAt
  const showInvitation = useAfterSolve(view.solved, view.solvedAt, AFTER_SOLVE.invitationAt);
  // 입력 중 숫자를 같은 브라우저의 공개 화면에 실시간으로 (2026-11-14, liveCodeEntry). 화면을 떠나면 비운다
  const liveCircuit = view.phase === 'active' ? active?.id ?? null : null;
  useEffect(() => { if (liveCircuit) publishLiveEntry({ circuit: liveCircuit, digits: entry.digits }); }, [liveCircuit, entry.digits]);
  useEffect(() => () => { if (liveCircuit) publishLiveEntry({ circuit: liveCircuit, digits: '' }); }, [liveCircuit]);
  if (!es || !ctx.escape) return null;
  const report = validateFinalRoom(room);
  const nextStep = ctx.escape.steps[es.stepIndex + 1];
  const restoredCount = view.circuits.filter((c) => c.restored).length;
  const start = () => void run({ type: 'ESCAPE_ADVANCE', toStep: es.stepIndex + 1 }, 'ROOM 3 시작');
  const openHints = () => { setHintFlash((n) => n + 1); hintRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        FINAL STAGE · ROOM 3 {room.title} ·{' '}
        {view.phase === 'waiting' ? <b>미션 안내 · 운영자 시작 대기</b> : view.solved ? <b>{showInvitation ? '완료 · 초대장 공개 중' : '완료 · 수리·출발 → 종착역 도착 뒤 초대장'}</b> : <b>보안 회로 {active?.label} 인증 중 ({restoredCount}/{view.circuits.length} 복구)</b>}
      </div>
      {report.errors.length > 0 && <div className="lib-op-guide pr-op-pending"><b>설정 오류</b><ul>{report.errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      <div className="sr-op-stage">
        <FinalRoomBoard room={view} names={names} busy={busy} showInvitation={showInvitation}
          entry={view.phase === 'active' ? entry : undefined}
          onStart={view.phase === 'waiting' && nextStep?.kind === 'investigation' ? start : undefined}
          onHintRequest={view.phase === 'active' ? openHints : undefined} />
      </div>
      {view.phase === 'active' && <p className="hint">키패드를 누르거나, 입력칸을 누른 뒤 키보드로 입력 (숫자 · Backspace · Esc 지움 · Enter 확인). 틀려도 감점·초기화 없음. 입력 숫자는 이 노트북 브라우저에서 연 공개 화면에 실시간으로 보입니다 (다른 기기의 공개 화면에는 결과만).</p>}
      {active && view.phase === 'active' && (
        <div className={`fr-op-row${hintFlash ? ' flash' : ''}`} ref={hintRef} key={hintFlash}>
          <DuoHintBox room={room} view={view} circuitId={active.id} state={state} ctx={ctx} busy={busy}
            onBuy={(hintNo, ids) => run({ type: 'ESCAPE_DUO_HINT', roomId: room.id, circuit: active.id, hintNo, participantIds: ids }, `회로 ${active.label} 힌트 ${hintNo} 공개`)} />
        </div>
      )}
      <div className="xw-op-actions">
        <label className="hint"><input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} /> 정답 보기 (운영자만)</label>
        {showAnswers && <span className="hint">{room.circuits.map((c) => `회로 ${c.label}: ${c.code}`).join(' · ')}</span>}
      </div>
      <div className="xw-op-actions">
        <button className="primary" disabled={busy || !view.solved || nextStep?.kind !== 'ending'}
          onClick={() => void run({ type: 'ESCAPE_ADVANCE', toStep: es.stepIndex + 1 }, '엔딩 광장으로 이동')}>
          엔딩 광장으로 ▶
        </button>
        <span className="hint">{view.solved
          ? `프로젝터: 수리 완료 → 자동 출발 → 종착역 도착 → 초대장 (해결 뒤 약 ${Math.round(AFTER_SOLVE.invitationAt / 1000)}초, 자동). 초대장을 충분히 보여 준 뒤 눌러 주세요 (광장은 자동으로 열리지 않음).`
          : view.phase === 'waiting'
            ? `프로젝터: 터널 도착·고장 연출 약 ${Math.round(malfunctionTotalMs() / 1000)}초 뒤 미션 안내가 나옵니다.`
            : '두 회로를 모두 인증하면 소망호가 수리되어 자동으로 출발하고, 종착역에 도착하면 초대장이 나옵니다.'}</span>
      </div>
    </section>
  );
}

/**
 * 선택 힌트 구매: 다음 힌트(차례대로) 하나를, 고른 참가자 2명이 각 hintCost점씩 기부해 공개한다.
 * 고를 수 있는 사람: 탑승했고 점수가 hintCost 이상. 최종 판정(중복·부족·순서)은 서버 엔진이 다시 한다.
 */
function DuoHintBox({ room, view, circuitId, state, ctx, busy, onBuy }: {
  room: FinalRoom; view: PublicFinalRoom; circuitId: string; state: GameState; ctx: GameContext; busy: boolean;
  onBuy: (hintNo: number, ids: [string, string]) => Promise<void>;
}) {
  const circuit = view.circuits.find((c) => c.id === circuitId)!;
  const cost = duoHintCost(room);
  const nextNo = circuit.hints.findIndex((h) => !h.text) + 1; // 0이면 다 삼
  const [picked, setPicked] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setPicked([]); setConfirm(false); }, [circuitId, nextNo]);
  const people = ctx.participants.filter((p) => state.boarded[p.id]);
  const pts = (id: string) => state.exp[id] ?? 0;
  const toggle = (id: string) => { setConfirm(false); setPicked((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length < 2 ? [...s, id] : s)); };
  const name = (id: string) => { const p = ctx.participants.find((x) => x.id === id); return p ? (p.displayName ?? p.name) : id; };
  if (circuit.hints.length === 0) return null;
  return (
    <div className="fr-op-box">
      <b>선택 힌트 · 회로 {circuit.label} ({circuit.hints.filter((h) => h.text).length}/{circuit.hints.length} 공개)</b>
      {nextNo === 0 ? <span className="hint">이 회로의 힌트를 모두 공개했습니다.</span> : (
        <>
          <span className="hint">힌트 {nextNo}: 참가자 2명이 각 {cost}점을 기부하면 공개됩니다 (두 사람 모두 가능할 때만 차감).</span>
          <div className="fr-op-people">
            {people.map((p) => {
              const can = pts(p.id) >= cost;
              return (
                <button key={p.id} className={picked.includes(p.id) ? 'primary' : ''} disabled={busy || !can || (!picked.includes(p.id) && picked.length >= 2)}
                  onClick={() => toggle(p.id)} title={can ? undefined : '점수 부족'}>
                  {p.displayName ?? p.name} · {pts(p.id)}점
                </button>
              );
            })}
          </div>
          {!confirm ? (
            <button disabled={busy || picked.length !== 2} onClick={() => setConfirm(true)}>힌트 {nextNo} 공개 준비</button>
          ) : (
            <div className="pr-op-confirm">
              {name(picked[0]!)} · {name(picked[1]!)} 님에게서 각 {cost}점을 차감하고 힌트 {nextNo}을(를) 공개할까요?{' '}
              <button className="primary" disabled={busy} onClick={() => void onBuy(nextNo, [picked[0]!, picked[1]!])}>확인</button>{' '}
              <button disabled={busy} onClick={() => setConfirm(false)}>취소</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function EndingPanel({ view, send }: { view: PublicView; send: Send }) {
  const plaza = view.escape?.plaza ?? null;
  const phase = usePhotoPhase(plaza?.photo);
  const [busy, setBusy] = useState(false);
  if (!plaza) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const boarded = view.participants.filter((p) => p.boarded).length;
  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">
        엔딩 광장 · 참가자 {boarded}명이 휴대폰으로 움직일 수 있습니다 (운영자는 관찰자) ·{' '}
        <b>{phase.kind === 'free' ? '자유 이동' : phase.kind === 'countdown' ? `단체 사진 ${phase.secondsLeft}초 전` : '단체 사진 · 멈춤'}</b>
      </div>
      <div className="xw-op-actions">
        <button className="primary" disabled={busy || phase.kind !== 'free'} onClick={() => void run({ type: 'ESCAPE_PHOTO', action: 'start' }, '단체 사진 카운트다운 시작')}>📸 단체 사진 카운트다운</button>
        <button disabled={busy || phase.kind === 'free'} onClick={() => void run({ type: 'ESCAPE_PHOTO', action: 'resume' }, '다시 자유 이동')}>
          {phase.kind === 'countdown' ? '카운트다운 취소' : '다시 움직이기'}
        </button>
        <span className="hint">캐릭터 자리는 옮기지 않습니다. 0이 되면 그 자리에서 멈춥니다.</span>
      </div>
      {/* 시상 (2026-11-14: 눈에 띄게) — 기존 최종 순위 오버레이(시상대 1·2·3위 + 나머지 순위)를 광장 위에 켜고 끈다 (ESCAPE_RANKING) */}
      <div className="xw-op-actions end-award">
        {plaza.rankingVisible
          ? <button className="end-award-btn on" disabled={busy} onClick={() => void run({ type: 'ESCAPE_RANKING', visible: false }, '시상 닫기')}>🏆 시상 닫기</button>
          : <button className="primary end-award-btn" disabled={busy} onClick={() => void run({ type: 'ESCAPE_RANKING', visible: true }, '시상 시작')}>🏆 시상 시작</button>}
        <span className="hint">{plaza.rankingVisible ? '프로젝터: 광장 위에 시상대(1·2·3위)와 최종 순위 표시 중' : '누르면 프로젝터 광장 위에 시상대(1·2·3위)와 최종 순위가 나옵니다'} · 장면·캐릭터 자리·단체 사진은 그대로입니다.</span>
      </div>
    </section>
  );
}

/**
 * 해결 뒤 afterMs가 지났는가 (운영자 화면 초대장 시점, 프로젝터 최종 여정과 같은 시간표).
 * 해결을 이 화면에서 직접 봤으면 그 순간(이 기기 시각)부터, 처음 연 화면이면 서버 기록 시각(solvedAt)부터.
 */
function useAfterSolve(solved: boolean, solvedAt: number | null, afterMs: number): boolean {
  const prev = useRef<boolean | null>(null);
  const anchor = useRef<number | null>(null);
  if (prev.current !== solved) {
    anchor.current = !solved ? null : prev.current === false ? Date.now() : solvedAt;
    prev.current = solved;
  }
  const at = anchor.current;
  const left = solved ? (at === null ? 0 : at + afterMs - Date.now()) : null;
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (left === null || left <= 0) return undefined;
    const t = window.setTimeout(tick, left + 16);
    return () => window.clearTimeout(t);
  }, [left !== null && left > 0, at]); // eslint-disable-line react-hooks/exhaustive-deps
  return left !== null && left <= 0;
}
