/**
 * STAGE 3 ROOM 3 「마지막 약속」 승인 v4 화면 미리보기 (#/room3). 서버·세션·실시간 동기화와 무관.
 *
 * - 가상 설정(finalRoomFixtures)과 가상 명단만 쓴다 (사진·실명 없음).
 * - 화면은 공개 화면·운영자 화면과 같은 FinalRoomBoard를 그대로 쓴다.
 *   「운영자처럼」을 켜면 운영자 패널과 같이 칸·키패드·시작 버튼이 실제로 동작한다 (같은 엔진 규칙, 이 페이지 안에서만).
 *   끄면 프로젝터와 같은 화면(FinalStageScreen: 도착·고장 → ROOM 3 → 수리·자동 출발 → 종착역 → 초대장). 단계를 고른 시각이 연출 기준.
 * - 「엔딩 광장 진입」: 광장 배경 그림 위 안내 문구만 (실제 광장의 캐릭터·순위·단체 사진은 프로젝터 로비 화면이 그린다).
 * (배포 빌드에는 이 페이지가 들어가지 않는다 — vite.config의 production 입력에 index.html 없음)
 */
import { useMemo, useState } from 'react';
import type { GameCommand } from '../game/types';
import { FinalStageScreen, PlazaEntryBanner } from '../projector/FinalJourneyScene';
import { FINAL_JOURNEY_ASSETS } from '../projector/finalJourney';
import { FinalRoomBoard } from '../projector/FinalRoomBoard';
import { useCodeEntry } from '../projector/room3CodeEntry';
import { ROOM3_PREVIEW_STEPS, ROOM3_START, room3PreviewContext, room3PreviewEngine, room3PreviewMech, room3PreviewView } from './room3PreviewState';

const SIZES = [
  { label: '창 크기', w: 0, h: 0 },
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

const NAMES = Object.fromEntries(room3PreviewContext.participants.map((p) => [p.id, p.displayName ?? p.name]));

export function Room3Preview() {
  const [stepIndex, setStepIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [size, setSize] = useState(0);
  const [panel, setPanel] = useState(true);
  const [operable, setOperable] = useState(false);
  const [tick, setTick] = useState(0);
  const step = ROOM3_PREVIEW_STEPS[stepIndex]!;
  const { engine, errors } = useMemo(() => room3PreviewEngine(step.commands, Date.now(), step.waiting), [stepIndex, nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const view = useMemo(() => room3PreviewView(engine), [engine, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = view.escape?.finalRoom ?? null;
  const plaza = view.escape?.plaza ?? null;
  const [lastError, setLastError] = useState<string | null>(null);
  const active = room?.circuits.find((c) => c.active) ?? null;
  const dispatch = (cmd: GameCommand) => {
    const r = engine.dispatch(cmd, Date.now());
    setLastError(r.ok ? null : r.error);
    setTick((t) => t + 1);
  };
  const entry = useCodeEntry({
    disabled: !active || room?.phase !== 'active',
    resetKey: `${active?.id ?? '-'}${nonce}`,
    onSubmit: (code) => { if (active) dispatch(room3PreviewMech({ kind: 'auth', circuit: active.id, code })); },
  });
  const s = SIZES[size]!;
  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>ROOM 3 미리보기 (v4)</strong>
          <span className="r1p-src">가상 설정 (테스트)</span>
          <span className="r1p-group">
            {ROOM3_PREVIEW_STEPS.map((x, i) => (
              <button key={x.label} className={i === stepIndex ? 'primary' : ''} onClick={() => { setStepIndex(i); setNonce((n) => n + 1); setLastError(null); }}>{x.label}</button>
            ))}
          </span>
          <span className="r1p-group">
            {SIZES.map((x, i) => <button key={x.label} className={i === size ? 'primary' : ''} onClick={() => setSize(i)}>{x.label}</button>)}
          </span>
          <label><input type="checkbox" checked={operable} onChange={(e) => setOperable(e.target.checked)} /> 운영자처럼 (끄면 프로젝터 읽기 전용)</label>
          <button onClick={() => setPanel(false)}>도구 숨기기</button>
          {(errors.length > 0 || lastError) && <span className="r1p-err">{lastError ?? errors[0]}</span>}
        </div>
      )}
      {!panel && <button className="r1p-show" onClick={() => setPanel(true)}>도구</button>}
      <div className="r1p-stage">
        <div className={`projector-frame ${s.w ? 'r1p-fixed' : ''}`} style={s.w ? { width: s.w, height: s.h } : undefined}>
          <div className="projector">
            {/* key: 단계를 고르면 새로 연 화면처럼 (재접속과 같이 연출 없이 지금 상태). 운영자 입력은 실시간 연출 */}
            <div className="overlay" style={{ pointerEvents: operable ? 'auto' : undefined }}>
              {room && operable && (
                <FinalRoomBoard key={nonce} room={room} names={NAMES}
                  entry={room.phase === 'active' ? entry : undefined}
                  onStart={room.phase === 'waiting' ? () => dispatch(ROOM3_START) : undefined}
                  onHintRequest={room.phase === 'active' ? () => setLastError('미리보기: 힌트 기부 선택은 운영자 패널에서 합니다') : undefined} />
              )}
              {room && !operable && <FinalStageScreen key={nonce} view={view} room={room} names={NAMES} />}
              {plaza && (
                <div key={nonce} className="fj-screen"><img className="fj-layer" src={FINAL_JOURNEY_ASSETS.plaza} alt="" style={{ inset: 0, width: '100%', height: '100%' }} /><PlazaEntryBanner view={view} /></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
