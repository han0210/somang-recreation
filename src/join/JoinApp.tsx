/**
 * 참가자 탑승 페이지 (/join/, 휴대폰).
 * QR → 이름 입력 → 본인 확인 → 탑승. 판단은 모두 서버(participant-join)가 하고,
 * 이 화면은 joinController의 상태만 그린다. 운영자 조작·정답 데이터는 없다.
 */
import { type FormEvent, useEffect, useState, useSyncExternalStore } from 'react';
import { PixelAvatar } from '../shared/PixelAvatar';
import { getSupabase } from '../sync/supabaseClient';
import { createSupabasePublicApi } from '../sync/supabasePublicApi';
import { createJoinController, type JoinController } from './joinController';
import { browserTokenStore, createSupabaseJoinInvoke } from './supabaseJoin';

type Boot = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'ready'; controller: JoinController };

export function JoinApp() {
  const [boot, setBoot] = useState<Boot>({ kind: 'loading' });

  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      setBoot({ kind: 'error', message: '탑승 서버가 설정되지 않았습니다. 운영자에게 알려 주세요.' });
      return;
    }
    let cancelled = false;
    createSupabasePublicApi(client).resolveSessionId().then(
      (sessionId) => {
        if (cancelled) return;
        if (!sessionId) return setBoot({ kind: 'error', message: '아직 탑승을 받지 않고 있어요. 잠시 후 다시 열어 주세요.' });
        const controller = createJoinController({ sessionId, invoke: createSupabaseJoinInvoke(client), tokens: browserTokenStore });
        setBoot({ kind: 'ready', controller });
        void controller.init();
      },
      () => { if (!cancelled) setBoot({ kind: 'error', message: '연결이 불안정해요. 페이지를 새로고침해 주세요.' }); },
    );
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="join">
      <h1 className="join-title">소망부 구원열차 탑승</h1>
      {boot.kind === 'loading' && <p className="join-muted">불러오는 중…</p>}
      {boot.kind === 'error' && <p className="join-message">{boot.message}</p>}
      {boot.kind === 'ready' && <JoinFlow controller={boot.controller} />}
    </main>
  );
}

function JoinFlow({ controller }: { controller: JoinController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const [name, setName] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim()) void controller.submitName(name);
  };

  switch (state.kind) {
    case 'loading':
    case 'busy':
      return <p className="join-muted">확인 중…</p>;
    case 'enterName':
      return (
        <form className="join-form" onSubmit={submit}>
          <label htmlFor="join-name">이름을 입력해 주세요</label>
          <input id="join-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"
            maxLength={30} enterKeyHint="go" autoFocus />
          <button className="join-primary" type="submit" disabled={!name.trim()}>확인</button>
          {state.message && <p className="join-message" role="alert">{state.message}</p>}
        </form>
      );
    case 'choose':
      return (
        <div className="join-choose">
          <p>같은 이름이 있어요. 본인을 골라 주세요.</p>
          {state.candidates.map((c) => (
            <button key={c.participantId} className="join-candidate" onClick={() => controller.choose(c.participantId)}>
              <PixelAvatar spec={c.avatar} width="48px" />
              <span>{c.name}</span>
            </button>
          ))}
          <button className="join-secondary" onClick={controller.back}>다시 입력</button>
        </div>
      );
    case 'confirm':
      return (
        <div className="join-confirm">
          <PixelAvatar spec={state.candidate.avatar} width="120px" />
          <p className="join-name">{state.candidate.name} 님이 맞나요?</p>
          {state.candidate.claimed && <p className="join-message">이미 다른 휴대폰으로 탑승한 이름이에요.</p>}
          <button className="join-primary" onClick={() => void controller.confirm()}>네, 탑승할게요</button>
          <button className="join-secondary" onClick={controller.back}>아니요, 다시 입력</button>
        </div>
      );
    case 'done':
      return (
        <div className="join-done">
          <PixelAvatar spec={state.participant.avatar} width="120px" />
          <p className="join-name">{state.participant.name} 님</p>
          <p>{state.boarded ? '탑승 완료! 앞 화면을 봐 주세요.' : '탑승 대기 중이에요. 운영자에게 알려 주세요.'}</p>
        </div>
      );
    case 'error':
      return (
        <div className="join-error">
          <p className="join-message" role="alert">{state.message}</p>
          {state.retry && <button className="join-primary" onClick={() => void controller.retry()}>다시 시도</button>}
        </div>
      );
  }
}
