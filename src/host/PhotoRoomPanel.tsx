/**
 * 운영자 FINAL STAGE · ROOM 1 「가려진 하계수양회 단체사진」 조작 패널.
 *
 * 참가자들이 말로 추리한 이름을 운영자가 가면에 넣어 제출한다 (ESCAPE_SUBMIT_ANSWER).
 * 판정·이름 중복 차단·비밀번호 잠금은 서버 엔진이 한다 — 이 화면의 버튼 비활성화는 편의일 뿐이다.
 * 정답(인물 대응·비밀번호)은 운영자 화면에만 보인다 (ctx.escape는 운영자 전용 콘텐츠).
 */
import { useState } from 'react';
import { maskPuzzleId, passwordPuzzleId, type PhotoRoom, validatePhotoRoom } from '../game/photoRoom';
import type { GameCommand, GameContext, GameState } from '../game/types';

interface Props {
  room: PhotoRoom;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
}

export function PhotoRoomPanel({ room, state, ctx, send }: Props) {
  const es = state.escape;
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState<Record<number, string>>({});
  const [code, setCode] = useState('');
  const [showAnswers, setShowAnswers] = useState(false);
  if (!es || !ctx.escape) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const solved = (id: string) => es.solvedPuzzleIds.includes(id);
  const masks = [...room.masks].sort((a, b) => a.no - b.no);
  const usedNames = masks.filter((m) => solved(maskPuzzleId(room, m.no))).map((m) => m.answer);
  const pwId = passwordPuzzleId(room);
  const unlocked = masks.every((m) => solved(maskPuzzleId(room, m.no)));
  const doorOpen = solved(pwId);
  const pwHints = es.hintLevels[pwId] ?? 0;
  const report = validatePhotoRoom(room);
  const step = ctx.escape.steps[es.stepIndex];
  const nextStep = ctx.escape.steps[es.stepIndex + 1];
  const lastWrong = [...es.attempts].reverse().find((a) => a.puzzleId === pwId && !a.correct);

  return (
    <section className="xw-op pr-op">
      <div className="xw-op-progress">
        FINAL STAGE · ROOM 1 {room.title} · 확인 <b>{usedNames.length} / {masks.length}</b>
        {doorOpen ? ' · 문 열림 (Room 1 완료)' : unlocked ? ' · 비밀번호 입력 가능' : ''}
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
        <thead><tr><th>가면</th><th>참가자 답 선택</th><th>상태</th><th>숫자</th><th>힌트</th></tr></thead>
        <tbody>
          {masks.map((m) => {
            const id = maskPuzzleId(room, m.no);
            const done = solved(id);
            const puzzle = ctx.escape!.puzzles.find((p) => p.id === id);
            const hintLevel = es.hintLevels[id] ?? 0;
            const last = [...es.attempts].reverse().find((a) => a.puzzleId === id);
            return (
              <tr key={m.no} className={done ? 'done' : ''}>
                <td>가면 {m.no}{m.status === 'pending' && <span className="hint"> (미확인)</span>}{showAnswers && <div className="hint">정답: {m.answer ?? '없음'}</div>}</td>
                <td>
                  {done ? <b>{m.answer}</b> : (
                    <span className="pr-op-names">
                      {room.names.map((n) => (
                        <button key={n} disabled={busy || usedNames.includes(n)} className={pick[m.no] === n ? 'accent' : ''}
                          onClick={() => setPick({ ...pick, [m.no]: n })}>{n}</button>
                      ))}
                      <button className="primary" disabled={busy || !pick[m.no]}
                        onClick={() => void run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: id, answer: pick[m.no]! })}>제출</button>
                    </span>
                  )}
                  {!done && last && !last.correct && <div className="hint">직전 오답: {last.answer}</div>}
                </td>
                <td>{done ? '확인 ✓' : '미확인'}</td>
                <td>{done || showAnswers ? m.digit : '·'}</td>
                <td>
                  {!done && puzzle && hintLevel < puzzle.hints.length && (
                    <button disabled={busy} onClick={() => void run({ type: 'ESCAPE_REVEAL_HINT', puzzleId: id, level: hintLevel + 1 }, '힌트 공개')}>힌트 공개 ({hintLevel}/{puzzle.hints.length})</button>
                  )}
                  {puzzle && hintLevel > 0 && <div className="hint">{puzzle.hints.slice(0, hintLevel).join(' / ')}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="xw-op-actions">
        <b>비밀번호</b>
        {!unlocked && <span className="hint">가면 5개를 모두 확인하면 입력할 수 있습니다.</span>}
        {unlocked && !doorOpen && (
          <>
            <input inputMode="numeric" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} placeholder="숫자 5자리" />
            <button className="primary" disabled={busy || code.trim().length === 0}
              onClick={() => { void run({ type: 'ESCAPE_SUBMIT_ANSWER', puzzleId: pwId, answer: code }); setCode(''); }}>입력</button>
            <button disabled={busy || pwHints >= room.password.hints.length}
              onClick={() => void run({ type: 'ESCAPE_REVEAL_HINT', puzzleId: pwId, level: pwHints + 1 }, '비밀번호 힌트 공개')}>
              힌트 {pwHints + 1 <= room.password.hints.length ? `${pwHints + 1}단계 공개` : '모두 공개됨'}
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
        <button className="primary" disabled={busy || !doorOpen || !nextStep}
          onClick={() => void run({ type: 'ESCAPE_ADVANCE', toStep: es.stepIndex + 1 }, '다음 단계')}>
          다음 단계 ▶ {nextStep ? `(${nextStep.title})` : ''}
        </button>
      </div>
    </section>
  );
}
