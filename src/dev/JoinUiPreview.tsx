/**
 * 참가자 휴대폰 화면 미리보기 (#/join-ui, 개발용 · 서버 무관). 배포 빌드에는 들어가지 않는다.
 *
 * 실제 화면(JoinScreen)과 실제 흐름 코드(createJoinController)를 그대로 쓰고, 서버(participant-join)·공개 상태·로비 동기화만 가상으로 바꾼다.
 * 이름은 모두 가상, 캐릭터 그림만 승인 명단 것을 빌린다 (실명은 화면·캡처에 쓰지 않음).
 *
 * 가상 서버 이름: 한소망(1명) · 이하늘(동명이인 2명) · 김연결(다른 휴대폰에 연결됨) · 그 밖 = 명단에 없음.
 * 주소 옵션:
 *  - #/join-ui?delay=1500  서버 응답 지연 ms (요청 중 화면 확인, 기본 400)
 *  - #/join-ui?net=fail    처음 한 번 네트워크 오류 (다시 시도 확인)
 *  - #/join-ui?others=3    로비에 다른 참가자 n명 (기본 3, 이름표 확인)
 *  - #/join-ui?pad=frozen  엔딩 광장 단체 사진 멈춤 상태의 이동 버튼만 (잠김 그림 확인)
 */
import { useMemo, useRef } from 'react';
import { officialParticipants } from '../data/officialRoster';
import type { PublicView } from '../game/publicView';
import { BOARDING_DOOR_X, endingScene, nearPortal } from '../lobby/geometry';
import type { LobbyPlayer, SnapshotMessage } from '../lobby/lobbySync';
import type { JoinBody, JoinCandidate } from '../server/participantJoin';
import { waitingView, type PublicStateSource } from '../sync/publicChannel';
import { type Boot, JoinScreen } from '../join/JoinApp';
import { createJoinController, type TokenStore } from '../join/joinController';
import { type LobbyConnector, PhoneLobby } from '../join/PhoneLobby';

const params = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '');
const FAKE_NAMES = ['한소망', '이하늘', '이하늘', '김연결', '박다온', '최새벽', '정노을', '윤바다', '강여름', '조가람'];

/** 가상 참가자 (그림만 승인 명단, 이름은 가상) */
function fakeCast() {
  return officialParticipants().slice(0, FAKE_NAMES.length).map((p, i) => ({ id: `fake-${i}`, name: FAKE_NAMES[i]!, avatar: p.avatar, seat: i }));
}

export function JoinUiPreview() {
  return params().get('pad') === 'frozen' ? <FrozenPad /> : <FakeJoin />;
}

function FakeJoin() {
  const boot = useMemo<Boot>(() => {
    const cast = fakeCast();
    const delay = Number(params().get('delay') ?? 400);
    let failOnce = params().get('net') === 'fail';
    const others = Math.max(0, Math.min(6, Number(params().get('others') ?? 3)));
    const boarded = new Set<string>();
    let me: string | null = null;
    let enterCalls = 0;
    let enterRequests = 0;

    // 가상 공개 상태 (실제 PublicStateSource와 같은 모양)
    const listeners = new Set<() => void>();
    let view: PublicView = waitingView();
    const publish = () => {
      view = { ...waitingView(), phase: 'lobby',
        participants: cast.map((p) => ({ ...p, boarded: boarded.has(p.id), enteredNext: false, points: 0, rank: null })) } as unknown as PublicView;
      listeners.forEach((l) => l());
    };
    publish();
    const source: PublicStateSource = {
      getView: () => view,
      subscribe: (l) => { listeners.add(l); return () => listeners.delete(l); },
      onSkipTravel: () => () => {},
      onSignal: () => () => {},
      hasReceived: () => true,
      refresh: () => {},
      close: () => {},
    };

    const candidate = (i: number): JoinCandidate => ({ participantId: cast[i]!.id, name: cast[i]!.name, avatar: cast[i]!.avatar, entered: boarded.has(cast[i]!.id), claimed: cast[i]!.name === '김연결' });
    const invoke = async (body: Record<string, unknown>): Promise<JoinBody> => {
      if (body.action === 'enter') enterRequests++;
      await new Promise((r) => setTimeout(r, delay));
      if (failOnce) { failOnce = false; throw new Error('가상 네트워크 오류'); }
      if (body.action === 'lookup') {
        const idx = cast.map((p, i) => (p.name === String(body.name).trim() ? i : -1)).filter((i) => i >= 0);
        if (!idx.length) return { ok: false, code: 'NOT_FOUND', error: '명단에서 이름을 찾지 못했어요. 운영자에게 알려 주세요. (가상)' };
        return { ok: true, candidates: idx.map(candidate) };
      }
      if (body.action === 'confirm') {
        me = String(body.participantId);
        const p = cast.find((c) => c.id === me)!;
        return { ok: true, deviceToken: 'fake-token', participant: { id: p.id, name: p.name, avatar: p.avatar }, entered: boarded.has(p.id) };
      }
      if (body.action === 'enter' && me) {
        enterCalls++;
        const x = Number(body.x);
        if (!nearPortal(x, undefined, BOARDING_DOOR_X)) return { ok: false, code: 'REJECTED', error: '소망호 문 앞에서 다시 눌러 주세요. (가상)' };
        boarded.add(me);
        publish();
        const p = cast.find((c) => c.id === me)!;
        return { ok: true, participant: { id: p.id, name: p.name, avatar: p.avatar }, entered: true, alreadyEntered: false };
      }
      return { ok: false, code: 'BAD_REQUEST', error: '가상 서버: 알 수 없는 요청' };
    };
    const store = new Map<string, string>();
    const tokens: TokenStore = { get: (s) => store.get(s) ?? null, set: (s, t) => { store.set(s, t); }, clear: (s) => { store.delete(s); } };
    const controller = createJoinController({ sessionId: 'preview', invoke, tokens });

    // 가상 로비 동기화: 다른 참가자 몇 명이 제자리에 서 있다 (이름표 확인용)
    const connect: LobbyConnector = ({ onSnapshot }) => {
      const timer = setInterval(() => {
        const ps: SnapshotMessage['ps'] = cast.filter((p) => p.id !== me && !boarded.has(p.id)).slice(0, others)
          .map((p, i) => [p.id, 250 + i * 70, 0, 'initial'] as [string, number, 0, string]);
        onSnapshot({ ps });
      }, 500);
      return { send() {}, leave() {}, close() { clearInterval(timer); } };
    };
    void controller.init();
    // 자동 확인(Playwright)용: 지금 화면 상태
    (window as unknown as { __joinUi?: unknown }).__joinUi = { state: () => controller.getState().kind, boarded: () => [...boarded], enterRequests: () => enterRequests, enterCalls: () => enterCalls };
    return { kind: 'ready', controller, source, connect };
  }, []);
  return <JoinScreen boot={boot} />;
}

/** 엔딩 광장 단체 사진 멈춤: 이동 버튼 잠김 그림 (탑승 버튼 없음) */
function FrozenPad() {
  const p = useMemo(() => fakeCast()[0]!, []);
  const playerRef = useRef<LobbyPlayer | null>(null);
  const view = useMemo(() => ({ ...waitingView(), phase: 'playing', participants: [{ ...p, boarded: true, enteredNext: false, points: 0, rank: null }] }) as unknown as PublicView, [p]);
  const connect = useMemo<LobbyConnector>(() => () => ({ send() {}, leave() {}, close() {} }), []);
  return (
    <main className="join join-landscape">
      <PhoneLobby participant={{ id: p.id, name: p.name, avatar: p.avatar }} view={view} connect={connect} mode="play" playerRef={playerRef} scene={endingScene(null)} frozen />
    </main>
  );
}
