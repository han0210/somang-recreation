/**
 * 운영자 FINAL STAGE · ROOM 2 「사계절의 봉인」 조작 패널.
 *
 * 공개 화면과 같은 장치 그림(SeasonsRoomBoard)을 클릭해서 조작한다 — 클릭은 ESCAPE_MECH 명령으로 서버에 보내고,
 * 판정(사진·문양 일치, 메달 방향, 비밀번호)과 진행 순서 검사는 서버 엔진이 한다.
 * 힌트 공개와 다음 단계(ROOM 3로)는 기존 Stage 3 명령을 그대로 쓴다. 정답은 「정답 보기」를 켤 때만 운영자 화면에 보인다.
 */
import { useEffect, useState } from 'react';
import { clearLocalPhotos, importLocalPhotos, listLocalPhotoKeys, onLocalPhotosChanged } from '../shared/localPhotos';
import { localPhotoKeys, type PublicSeasonsRoom, SEASON_LABEL, type SeasonsAction, type SeasonsRoom, seasonsPuzzleIds, validateSeasonsRoom } from '../game/seasonsRoom';
import type { GameCommand, GameContext, GameState } from '../game/types';
import type { Stage3Jump } from './stage3Jump';
import { SeasonsRoomBoard } from '../projector/SeasonsRoomBoard';

interface Props {
  room: SeasonsRoom;
  view: PublicSeasonsRoom;
  state: GameState;
  ctx: GameContext;
  send: (cmd: GameCommand, success?: string) => Promise<void>;
  /** Stage 3 「다음」: 다음 방까지 이어서 (2026-11-14, 방 완료 → 문 닫힘 → 다음 방에서 문 열림) */
  jump: Stage3Jump | null;
}

export function SeasonsRoomPanel({ room, view, state, ctx, send, jump }: Props) {
  const es = state.escape;
  const [busy, setBusy] = useState(false);
  const [showAnswers, setShowAnswers] = useState(false);
  if (!es || !ctx.escape) return null;
  const run = async (cmd: GameCommand, ok?: string) => { setBusy(true); try { await send(cmd, ok); } finally { setBusy(false); } };
  const act = (action: SeasonsAction) => void run({ type: 'ESCAPE_MECH', roomId: room.id, action });
  const ids = seasonsPuzzleIds(room);
  const report = validateSeasonsRoom(room);
  const hintButton = (id: string, list: string[], label: string, unlocked: boolean) => {
    const level = es.hintLevels[id] ?? 0;
    return (
      <button disabled={busy || !unlocked || level >= list.length || es.solvedPuzzleIds.includes(id)}
        onClick={() => void run({ type: 'ESCAPE_REVEAL_HINT', puzzleId: id, level: level + 1 }, `${label} 힌트 공개`)}>
        {label} 힌트 {level}/{list.length}
      </button>
    );
  };
  const stage = view.completed ? '완료' : view.view === 'photos' ? (view.photosSolved ? (view.keyTaken ? '상자 열기' : '열쇠 줍기') : '2-A 사진·문양') : view.view === 'medallions' ? '2-B 메달' : '출구 숫자 고리';

  return (
    <section className="xw-op sr-op">
      <div className="xw-op-progress">FINAL STAGE · ROOM 2 {room.title} · 지금: <b>{stage}</b></div>
      {(report.pending.length > 0 || report.errors.length > 0) && (
        <div className="lib-op-guide pr-op-pending">
          <b>설정 확인 필요 (최종 아님)</b>
          <ul>{[...report.errors, ...report.pending].map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      )}
      <LocalPhotoLoader keys={localPhotoKeys(room)} />
      <div className="sr-op-stage"><SeasonsRoomBoard room={view} onAction={act} busy={busy} /></div>
      <div className="xw-op-actions sr-op-meta">
        {hintButton(ids.photos, room.hints.photos, '사진', true)}
        {hintButton(ids.medallions, room.hints.medallions, '메달', view.photosSolved)}
        {hintButton(ids.lock, room.hints.lock, '자물쇠', view.medallionsSolved)}
        <label className="hint"><input type="checkbox" checked={showAnswers} onChange={(e) => setShowAnswers(e.target.checked)} /> 정답 보기 (운영자만)</label>
      </div>
      {showAnswers && (
        <div className="hint">
          사진: {room.photos.map((p) => `${p.id}=${p.season ? SEASON_LABEL[p.season] : '미확인'}`).join(' · ')}
          {' · '}순서 {room.solutionOrder.map((s) => SEASON_LABEL[s]).join(' → ')} · 메달 회전 {room.medallions.map((m) => ((m.target - m.start + 4) % 4)).join('·')} · 비밀번호 {room.password}
        </div>
      )}
      <div className="xw-op-actions">
        <button className="primary" disabled={busy || !view.completed || !jump || !!jump.blocked}
          onClick={() => { if (jump) { setBusy(true); void jump.run().finally(() => setBusy(false)); } }}>
          다음 ▶ {jump ? `(${jump.title})` : ''}
        </button>
        {!view.completed && <span className="hint">출구 자물쇠를 열면 다음 단계로 갈 수 있습니다.</span>}
      </div>
    </section>
  );
}

/**
 * 이 컴퓨터 브라우저에 사진 불러오기 (서버로 보내지 않음). 필요한 파일 이름: p1.jpg … (공개용 사본)
 * 같은 브라우저에서 연 공개 화면 창이 바로 이 사진을 보여 준다.
 */
export function LocalPhotoLoader({ keys }: { keys: string[] }) {
  const [loaded, setLoaded] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const refresh = () => void listLocalPhotoKeys().then(setLoaded);
    refresh();
    return onLocalPhotosChanged(refresh);
  }, []);
  if (keys.length === 0) return null;
  const missing = keys.filter((k) => !loaded.includes(k));
  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const r = await importLocalPhotos([...files], keys);
      setLoaded(await listLocalPhotoKeys());
      setMsg(`불러옴: ${r.saved.join(', ') || '없음'}${r.skipped.length ? ` · 건너뜀(필요한 파일 이름 아님): ${r.skipped.join(', ')}` : ''}`);
    } catch (e) {
      setMsg(`사진을 불러오지 못했습니다: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`lib-op-guide sr-op-photos${missing.length ? ' pr-op-pending' : ''}`}>
      <b>사진 ({keys.length - missing.length}/{keys.length} 준비됨)</b>
      {' '}<span className="hint">이 컴퓨터에만 저장 · 서버로 보내지 않음 · 필요한 파일: {keys.map((k) => `${k}.jpg`).join(', ')}</span>
      <div className="xw-op-actions">
        <label className="sr-op-file">
          사진 불러오기
          <input type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { void onFiles(e.target.files); e.target.value = ''; }} />
        </label>
        <button disabled={busy || loaded.length === 0} onClick={() => { void clearLocalPhotos().then(() => listLocalPhotoKeys().then(setLoaded)); setMsg('이 컴퓨터의 Stage 3 사진을 지웠습니다.'); }}>이 컴퓨터에서 사진 지우기</button>
        {missing.length > 0 && <span className="error">없음: {missing.join(', ')} → 공개 화면에 「사진 준비 중」</span>}
      </div>
      {msg && <div className="hint">{msg}</div>}
    </div>
  );
}
