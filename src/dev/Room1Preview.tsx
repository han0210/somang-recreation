/**
 * STAGE 3 ROOM 1 「가려진 하계수양회 단체사진」 디자인 미리보기 (#/room1). 서버·세션·실시간 동기화와 무관.
 *
 * - 노트북 개발 서버(npm run dev)에서만: private/stage3-room1.json(실제 설정)을 읽는다. 없거나 배포 빌드면 가상 설정(테스트)으로.
 *   (배포 빌드에는 이 페이지가 들어가지 않는다 — vite.config의 production 입력에 index.html 없음)
 * - 화면은 운영 공개 화면과 같은 PhotoRoomScreen을 그대로 쓴다 → CSS·컴포넌트를 고치면 바로 반영(HMR).
 * - 사진은 이 주소(localhost)의 브라우저 저장소에 한 번 불러와야 보인다 (실서버 주소와 저장소가 따로).
 * - 실제 설정이면 private/stage3-photos/의 하계수양회 사진(가면본·원본)을 자동으로 불러온다 (개발 서버만).
 * - #/room1?ratio=3:1 (가상 설정만): 사진 비율을 바꿔 가면·얼굴 공개가 실제 사진과 맞는지 확인한다.
 */
import { useEffect, useMemo, useState } from 'react';
import type { PhotoRoom } from '../game/photoRoom';
import { TEST_ROOM } from '../game/photoRoomFixtures';
import { LocalPhotoLoader } from '../host/SeasonsRoomPanel';
import { importLocalPhotos, listLocalPhotoKeys } from '../shared/localPhotos';
import { stage3LocalPhotoKeys } from '../host/Stage3Panel';
import { PhotoRoomScreen } from '../projector/PhotoRoomScreen';
import { type Room1PreviewStep, room1PreviewView } from './room1PreviewState';

/**
 * 가상 설정의 사진 주소를 로컬 키로 바꾼 미리보기용 방. 실제 운영과 같은 로컬 사진 경로(맞힌 얼굴 공개 포함)를 시험할 수 있다.
 * 사진 파일은 없으므로 기본은 「사진 준비 중」. 가짜 그림(room1-test-masked.jpg·room1-test-original.jpg)을 불러오면 표시된다.
 */
const TEST_PREVIEW_ROOM: PhotoRoom = { ...TEST_ROOM, maskedPhotoUrl: 'local:room1-test-masked', revealedPhotoUrl: 'local:room1-test-original' };

/**
 * 개발 서버 + 실제 설정일 때만: private/stage3-photos/의 가면 사진·원본 사진(room1-masked.jpg · room1-original.jpg)을
 * 이 브라우저 저장소(IndexedDB)로 자동으로 불러온다 — 「사진 불러오기」를 따로 누르지 않아도 하계수양회 사진으로 바로 확인.
 * 사진은 이 노트북의 개발 서버에서만 읽고 어디에도 올리지 않는다 (배포 빌드에는 이 페이지가 없다).
 */
async function autoLoadPrivatePhotos(room: PhotoRoom) {
  if (!import.meta.env.DEV) return;
  const keys = [room.maskedPhotoUrl, room.revealedPhotoUrl].flatMap((u) => (u?.startsWith('local:') ? [u.slice(6).toLowerCase()] : []));
  if (keys.length === 0) return;
  const have = await listLocalPhotoKeys();
  const files: File[] = [];
  for (const key of keys.filter((k) => !have.includes(k))) {
    const r = await fetch(`/private/stage3-photos/${key}.jpg`).catch(() => null);
    if (r?.ok) files.push(new File([await r.blob()], `${key}.jpg`, { type: 'image/jpeg' }));
  }
  if (files.length) await importLocalPhotos(files, keys);
}

const STEPS: { label: string; step: Room1PreviewStep }[] = [
  { label: '처음', step: { kind: 'start' } },
  { label: '가면 오답', step: { kind: 'wrongMask' } },
  ...[1, 2, 3, 4].map((n) => ({ label: `가면 ${n}개`, step: { kind: 'masks', solved: n } as Room1PreviewStep })),
  { label: '가면 5개 (비밀번호 단계)', step: { kind: 'masks', solved: 5 } },
  { label: '비밀번호 오답', step: { kind: 'wrongPassword' } },
  { label: '문 열림', step: { kind: 'open' } },
];
const SIZES = [
  { label: '창 크기', w: 0, h: 0 },
  { label: '1920×1080', w: 1920, h: 1080 },
  { label: '1366×768', w: 1366, h: 768 },
  { label: '1280×720', w: 1280, h: 720 },
];

export function Room1Preview() {
  const [room, setRoom] = useState<PhotoRoom>(TEST_PREVIEW_ROOM);
  const [source, setSource] = useState<'test' | 'private'>('test');
  const [stepIndex, setStepIndex] = useState(0);
  const [size, setSize] = useState(0);
  const [panel, setPanel] = useState(true);
  const [nonce, setNonce] = useState(0); // 같은 단계를 다시 눌러 연출(문 열림 등)을 다시 보기

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    fetch('/private/stage3-room1.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json: PhotoRoom) => { setRoom(json); setSource('private'); void autoLoadPrivatePhotos(json); })
      .catch(() => { /* 없으면 가상 설정 유지 */ });
  }, []);

  // now는 단계를 고를 때마다 새로 (연출 시작 시각), 같은 단계 다시 누르면 nonce로 다시 만든다
  // 사진 비율 맞춤 확인용 (가상 설정만): #/room1?ratio=3:1 처럼 사진 크기 비율을 바꿔 본다
  const ratio = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('ratio');
  const shownRoom = useMemo<PhotoRoom>(() => {
    const m = ratio?.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    return m && source === 'test' ? { ...room, photoSize: { w: Number(m[1]) * 1000, h: Number(m[2]) * 1000 } } : room;
  }, [room, ratio, source]);
  const { view, ctx, errors } = useMemo(() => room1PreviewView(shownRoom, STEPS[stepIndex]!.step, Date.now()), [shownRoom, stepIndex, nonce]);
  const keys = useMemo(() => stage3LocalPhotoKeys(ctx), [ctx]);
  const s = SIZES[size]!;
  const frameStyle = s.w ? { width: s.w, height: s.h } : undefined;

  return (
    <div className="r1p">
      {panel && (
        <div className="r1p-bar">
          <strong>ROOM 1 미리보기</strong>
          <span className={`r1p-src ${source}`}>{source === 'private' ? '실제 설정 (private, 이 노트북만)' : '가상 설정 (테스트)'}</span>
          <span className="r1p-group">
            {STEPS.map((x, i) => (
              <button key={x.label} className={i === stepIndex ? 'primary' : ''} onClick={() => { setStepIndex(i); setNonce((n) => n + 1); }}>{x.label}</button>
            ))}
          </span>
          <span className="r1p-group">
            {SIZES.map((x, i) => <button key={x.label} className={i === size ? 'primary' : ''} onClick={() => setSize(i)}>{x.label}</button>)}
          </span>
          <button onClick={() => setPanel(false)}>도구 숨기기</button>
          {errors.length > 0 && <span className="r1p-err">일부 단계를 만들 수 없음: {errors[0]}</span>}
          <details className="r1p-photos"><summary>사진 불러오기 ({keys.join(', ')})</summary><LocalPhotoLoader keys={keys} /></details>
        </div>
      )}
      {!panel && <button className="r1p-show" onClick={() => setPanel(true)}>도구</button>}
      <div className="r1p-stage">
        <div className={`projector-frame ${s.w ? 'r1p-fixed' : ''}`} style={frameStyle}>
          <div className="projector">
            <div className="overlay"><PhotoRoomScreen view={view} /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
