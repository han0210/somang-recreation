/**
 * 엔딩 광장 위에 겹치는 단체 사진 표시 (공개 화면, 조작 없음).
 * 카운트다운 숫자 → 0이 되면 찰칵(흰 섬광) + 「단체 사진」 표시. 멈춤은 운영자가 재개할 때까지 유지된다.
 * 캐릭터 자리는 바꾸지 않는다 (ProjectorLobby frozen이 멈춘 순간의 자리를 그대로 그림).
 */
import type { PhotoPhase } from '../shared/photoPhase';

export function EndingPlazaOverlay({ phase }: { phase: PhotoPhase }) {
  if (phase.kind === 'free') return null;
  return (
    <div className="end-photo" aria-live="polite">
      {phase.kind === 'countdown' && <div key={phase.secondsLeft} className="end-count">{phase.secondsLeft}</div>}
      {phase.kind === 'frozen' && <><div className="end-flash" /><div className="end-tag">📸 소망부 단체 사진</div></>}
    </div>
  );
}
