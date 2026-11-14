/**
 * 운영자 FINAL STAGE · ROOM 1 「가려진 하계수양회 단체사진」 조작 패널.
 *
 * - 가면 답: 참가자들이 말로 추리한 이름을 운영자가 가면에 넣고, 맞힌 참가자(정답자)를 골라 제출한다 (ESCAPE_SUBMIT_ANSWER + participantId).
 *   정답이면 서버가 그 참가자에게 EXP를 한 번만 준다 (이미 확인된 가면은 서버가 거절 → 이중 지급 없음).
 * - 힌트: 힌트 번호(1~5, 순서 자유)와 요청한 참가자를 고르고 차감 EXP를 확인한 뒤 공개한다 (ESCAPE_ROOM_HINT).
 *   차감액은 서버가 설정(photoRoomScoring)에서 정한다 — 이 화면의 숫자는 안내용이며 클라이언트는 금액을 보내지 않는다.
 * - 판정·이름 중복 차단·EXP 부족·비밀번호 잠금은 모두 서버 엔진이 한다. 이 화면의 버튼 비활성화는 편의일 뿐이다.
 * 정답(인물 대응·비밀번호)은 운영자 화면에만 보인다 (ctx.escape는 운영자 전용 콘텐츠).
 */
import { useState } from 'react';
import { maskPuzzleId, passwordPuzzleId, photoRoomScoring, roomHintId, type PhotoRoom, validatePhotoRoom } from '../game/photoRoom';
import type { GameCommand, GameContext, GameState } from '../game/types';
import type { Stage3Jump } from './stage3Jump';

interface Props {
  room: PhotoRoom;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
  /** Stage 3 「다음」: 다음 방까지 이어서 (2026-11-14, 방 완료 → 블랙아웃 → 다음 방) */
  jump: Stage3Jump | null;
}

/** 정답자 없음 (점수 없이 판정만) */
const NOBODY = '';

export function PhotoRoomPanel({ room, state, ctx, send, jump }: Props) {
  const es = state.escape;
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [solver, setSolver] = useState<Record<number, string>>({});
  const [code, setCode] = useState('');
  const [pwSolver, setPwSolver] = useState(NOBODY);
  const [hintNo, setHintNo] = useState<number | null>(null);
  const [hintBy, setHintBy] = useState(NOBODY);
  const [showAnswers, setShowAnswers] = useState(false);
  if (!es || !ctx.escape) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const scoring = photoRoomScoring(room);
  const nameOf = (id: string) => ctx.participants.find((p) => p.id === id)?.name ?? id;
  const expOf = (id: string) => state.exp[id] ?? 0;
  // 점수 대상 = 입장(boarded)한 참가자. 운영자는 참가자 명단에 없다.
  const players = ctx.participants.filter((p) => state.boarded[p.id]).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  const solved = (id: string) => es.solvedPuzzleIds.includes(id);
  const masks = [...room.masks].sort((a, b) => a.no - b.no);
  const usedNames = masks.filter((m) => solved(maskPuzzleId(room, m.no))).map((m) => m.answer);
  const pwId = passwordPuzzleId(room);
  const unlocked = masks.every((m) => solved(maskPuzzleId(room, m.no)));
  const doorOpen = solved(pwId);
  const pwHints = es.hintLevels[pwId] ?? 0;
  const report = validatePhotoRoom(room);
  const step = ctx.escape.steps[es.stepIndex];
  const lastWrong = [...es.attempts].reverse().find((a) => a.puzzleId === pwId && !a.correct);
  const hintInfo = (no: number) => es.roomHints?.[roomHintId(room, no)];
  const revealedCount = room.clues.filter((_, i) => hintInfo(i + 1)).length;
  const hintShort = hintBy !== NOBODY && expOf(hintBy) < scoring.hint;

  const SolverSelect = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} disabled={busy}>
      <option value={NOBODY}>정답자 없음 (점수 없음)</option>
      {players.map((p) => <option key={p.id} value={p.id}>{p.name} ({expOf(p.id)} EXP)</option>)}
    </select>
  );

  return (
    <section className="xw-op pr-op">
      <div className="xw-op-progress">
        FINAL STAGE · ROOM 1 {room.title} · 확인 <b>{usedNames.length} / {masks.length}</b>
        {doorOpen ? ' · 문 열림 (Room 1 완료)' : unlocked ? ' · 비밀번호 입력 가능' : ''}
      </div>
      <div className="hint pr-op-scoring">
        점수(임시값, 설정에서 변경): 가면 정답 <b>+{scoring.maskCorrect}</b> · 힌트 요청 <b>−{scoring.hint}</b> · 비밀번호 <b>+{scoring.password}</b> EXP. 잘못 준 점수는 아래 지급 기록에서 취소하세요.
      </div>

      {(report.pending.length > 0 || report.errors.length > 0) && (
        <div className="lib-op-guide pr-op-pending">
          <b>설정 확인 필요 (최종 아님)</b>
          <ul>
            {report.errors.map((e) => <li key={e} className="error">{e}</li>)}
            {report.pending.map((p) => <li key={p}>{p}</li>)}
            {!report.solve.unique && <li>현재 확인된 단서로 가능한 배정 {report.solve.candidates.length}개 (유일해 아님)</li>}
          </ul>
        </div>
      )}

      <label className="hint"><input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} /> 정답 보기 (운영자만)</label>
      <table className="pr-op-masks">
        <thead><tr><th>가면</th><th>참가자 답 · 정답자</th><th>상태</th><th>숫자</th></tr></thead>
        <tbody>
          {masks.map((m) => {
            const id = maskPuzzleId(room, m.no);
            const done = solved(id);
            const last = [...es.attempts].reverse().find((a) => a.puzzleId === id);
            const credited = state.grants.find((g) => g.questionId === id && !g.revoked);
            return (
              <tr key={m.no} className={done ? 'done' : ''}>
                <td>가면 {m.no}{m.status === 'pending' && <span className="hint"> (미확인)</span>}{showAnswers && <div className="hint">정답: {m.answer ?? '없음'}</div>}</td>
                <td>
                  {done ? <b>{m.answer}{credited ? ` · ${nameOf(credited.participantId)} +${credited.amount}` : ''}</b> : (
                    <>
                      <span className="pr-op-names">
                        {room.names.map((n) => (
                          <button key={n} disabled={busy || usedNames.includes(n)} className={pick[m.no] === n ? 'accent' : ''}
                            onClick={() => setPick({ ...pick, [m.no]: n })}>{n}</button>
                        ))}
                      </span>
                      <div className="pr-op-row">
                        <SolverSelect value={solver[m.no] ?? NOBODY} onChange={(v) => setSolver({ ...solver, [m.no]: v })} />
                        <button className="primary" disabled={busy || !pick[m.no]}
                          onClick={() => {
                            const who = solver[m.no] ?? NOBODY;
                            void run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: id, answer: pick[m.no]!, ...(who ? { participantId: who } : {}) });
                          }}>제출</button>
                      </div>
                    </>
                  )}
                  {!done && last && !last.correct && <div className="hint">직전 오답: {last.answer}</div>}
                </td>
                <td>{done ? '확인 ✓' : '미확인'}</td>
                <td>{done || showAnswers ? m.digit : '·'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="pr-op-hints">
        <b>힌트 공개 ({revealedCount} / {room.clues.length})</b> <span className="hint">번호 순서와 상관없이 공개할 수 있습니다. 요청한 참가자에게서 −{scoring.hint} EXP.</span>
        <div className="pr-op-row">
          {room.clues.map((c, i) => {
            const no = i + 1;
            const info = hintInfo(no);
            return (
              <button key={c.id} disabled={busy || !!info || doorOpen} className={hintNo === no ? 'accent' : ''}
                title={info ? `공개됨 · ${nameOf(info.by)} −${info.cost}` : c.text}
                onClick={() => setHintNo(hintNo === no ? null : no)}>힌트 {no}{info ? ' ✓' : ''}</button>
            );
          })}
        </div>
        {hintNo !== null && !hintInfo(hintNo) && (
          <div className="pr-op-confirm">
            <div className="hint">공개될 문장: {room.clues[hintNo - 1]?.text}</div>
            <div className="pr-op-row">
              <select value={hintBy} onChange={(e) => setHintBy(e.target.value)} disabled={busy}>
                <option value={NOBODY}>요청한 참가자 선택</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name} ({expOf(p.id)} EXP)</option>)}
              </select>
              {hintBy !== NOBODY && (
                <span className={hintShort ? 'error' : ''}>
                  {nameOf(hintBy)} {expOf(hintBy)} → {expOf(hintBy) - scoring.hint} EXP{hintShort ? ' (EXP 부족 — 공개 불가)' : ''}
                </span>
              )}
              <button className="primary" disabled={busy || hintBy === NOBODY || hintShort}
                onClick={() => {
                  const no = hintNo;
                  void run({ type: 'ESCAPE_ROOM_HINT', roomId: room.id, hintNo: no, participantId: hintBy }, `힌트 ${no} 공개 · ${nameOf(hintBy)} −${scoring.hint}`)
                    .then(() => { setHintNo(null); setHintBy(NOBODY); });
                }}>확인하고 공개</button>
              <button disabled={busy} onClick={() => { setHintNo(null); setHintBy(NOBODY); }}>취소</button>
            </div>
          </div>
        )}
        {revealedCount > 0 && (
          <ol className="hint">
            {room.clues.map((c, i) => {
              const info = hintInfo(i + 1);
              return info ? <li key={c.id} value={i + 1}>{c.text} — {nameOf(info.by)} −{info.cost}</li> : null;
            })}
          </ol>
        )}
      </div>

      <div className="xw-op-actions">
        <b>비밀번호</b>
        {!unlocked && <span className="hint">가면 5개를 모두 확인하면 화면 가운데 자물쇠가 나타나고 입력할 수 있습니다.</span>}
        {unlocked && !doorOpen && (
          <>
            <input inputMode="numeric" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="숫자 5자리" />
            <SolverSelect value={pwSolver} onChange={setPwSolver} />
            <button className="primary" disabled={busy || code.trim().length === 0}
              onClick={() => { void run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: pwId, answer: code, ...(pwSolver ? { participantId: pwSolver } : {}) }); setCode(''); }}>입력</button>
            <button disabled={busy || pwHints >= room.password.hints.length}
              onClick={() => void run({ type: 'ESCAPE_REVEAL_HINT', puzzleId: pwId, level: pwHints + 1 }, '비밀번호 힌트 공개')}>
              자물쇠 안내 {pwHints + 1 <= room.password.hints.length ? `${pwHints + 1}단계 공개 (무료)` : '모두 공개됨'}
            </button>
            {lastWrong && <span className="hint">직전 오답: {lastWrong.answer}</span>}
            {showAnswers && <span className="hint">정답: {room.password.answer}</span>}
          </>
        )}
        {doorOpen && <span>문이 열렸습니다 ({room.password.answer})</span>}
      </div>
      {pwHints > 0 && <ol className="hint">{room.password.hints.slice(0, pwHints).map((h) => <li key={h}>{h}</li>)}</ol>}

      {room.landmarks && room.landmarks.length > 0 && (
        <div className="hint">기준 인물 (가려지지 않음): {room.landmarks.map((l) => `${l.name} — ${l.note}`).join(' · ')}</div>
      )}

      <div className="xw-op-actions">
        <span className="hint">현재 단계: {step?.title ?? '-'}</span>
        <button className="primary" disabled={busy || !doorOpen || !jump || !!jump.blocked}
          onClick={() => { if (jump) { setBusy(true); void jump.run().finally(() => setBusy(false)); } }}>
          다음 ▶ {jump ? `(${jump.title})` : ''}
        </button>
      </div>
    </section>
  );
}
