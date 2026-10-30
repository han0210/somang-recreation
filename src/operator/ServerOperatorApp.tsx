/**
 * 서버 모드 운영자 화면 (/operator).
 * 1) Supabase Auth 로그인 (운영자 계정, 참가자 등록과 별개)
 * 2) 운영자 권한 확인 (public.is_operator)
 * 3) 활성 세션과 비공개 콘텐츠를 RLS 권한으로 읽기 → 이 시점에만 정답이 브라우저에 들어온다
 * 4) RemoteHostStore로 명령을 Edge Function에 보낸다
 */
import { GameTitle } from '../shared/GameTitle';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { type FormEvent, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { GameContext } from '../game/types';
import { HostPanel } from '../host/HostPanel';
import { DevicePanel } from './DevicePanel';
import { getSupabase } from '../sync/supabaseClient';
import { createRemoteHostStore } from './remoteHostStore';
import { createSupabaseRemoteApi } from './supabaseRemoteApi';

type Loaded =
  | { kind: 'loading' }
  | { kind: 'forbidden' }
  | { kind: 'noSession' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; sessionId: string; title: string; ctx: GameContext };

function isGameContext(v: unknown): v is GameContext {
  const c = v as Record<string, unknown> | null;
  return !!c && Array.isArray(c.participants) && Array.isArray(c.questions) && Array.isArray(c.stages) && !!c.config;
}

async function loadOperatorData(client: SupabaseClient): Promise<Loaded> {
  const { data: isOp, error: opError } = await client.rpc('is_operator');
  if (opError) return { kind: 'error', message: '권한을 확인하지 못했습니다.' };
  if (isOp !== true) return { kind: 'forbidden' };
  const { data: session, error: sError } = await client.from('game_sessions').select('id, title').eq('is_active', true).maybeSingle();
  if (sError) return { kind: 'error', message: '세션을 불러오지 못했습니다.' };
  if (!session) return { kind: 'noSession' };
  const { id, title } = session as { id: string; title: string };
  const { data: row, error: cError } = await client.from('game_content').select('content').eq('session_id', id).maybeSingle();
  if (cError || !row) return { kind: 'error', message: '게임 콘텐츠를 불러오지 못했습니다.' };
  const content: unknown = (row as { content: unknown }).content;
  if (!isGameContext(content)) return { kind: 'error', message: '게임 콘텐츠 형식이 올바르지 않습니다.' };
  return { kind: 'ready', sessionId: id, title, ctx: content };
}

export function ServerOperatorApp() {
  const client = getSupabase()!;
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });

  useEffect(() => {
    void client.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [client]);

  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    setLoaded({ kind: 'loading' });
    void loadOperatorData(client).then(setLoaded, () => setLoaded({ kind: 'error', message: '서버에 연결하지 못했습니다.' }));
  }, [client, userId]);

  if (session === undefined) return <div className="operator-center">불러오는 중…</div>;
  if (!session) return <LoginForm client={client} />;

  const signOut = () => void client.auth.signOut();
  switch (loaded.kind) {
    case 'loading':
      return <div className="operator-center">운영자 정보를 불러오는 중…</div>;
    case 'forbidden':
      return <div className="operator-center">이 계정에는 운영자 권한이 없습니다. <button onClick={signOut}>로그아웃</button></div>;
    case 'noSession':
      return <div className="operator-center">활성화된 게임 세션이 없습니다. 설정 체크리스트의 콘텐츠 등록 단계를 확인해 주세요. <button onClick={signOut}>로그아웃</button></div>;
    case 'error':
      return <div className="operator-center">{loaded.message} <button onClick={signOut}>로그아웃</button></div>;
    case 'ready':
      return <RemoteOperator client={client} data={loaded} onSignOut={signOut} />;
  }
}

function LoginForm({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: authError } = await client.auth.signInWithPassword({ email, password });
    setBusy(false);
    // 실패 원인(계정 존재 여부 등)은 구분해서 알려 주지 않는다
    if (authError) setError('로그인에 실패했습니다. 이메일과 비밀번호를 확인해 주세요.');
  };

  return (
    <form className="operator-login" onSubmit={submit}>
      <GameTitle variant="panel" />
      <h2>운영자 로그인</h2>
      <label>이메일<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
      <label>비밀번호<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
      <button className="primary" type="submit" disabled={busy}>{busy ? '확인 중…' : '로그인'}</button>
      {error && <p className="toast error">{error}</p>}
    </form>
  );
}

const CONNECTION_LABEL = { connecting: '연결 중', live: '실시간 연결됨', reconnecting: '재연결 중' } as const;

function RemoteOperator({ client, data, onSignOut }: { client: SupabaseClient; data: Extract<Loaded, { kind: 'ready' }>; onSignOut(): void }) {
  const store = useMemo(() => createRemoteHostStore(data.ctx, data.sessionId, createSupabaseRemoteApi(client)), [client, data]);
  const [startError, setStartError] = useState<string | null>(null);
  useEffect(() => {
    store.start().catch(() => setStartError('이벤트 기록을 불러오지 못했습니다. 새로고침해 주세요.'));
    return () => store.close();
  }, [store]);
  const sync = useSyncExternalStore(store.subscribe, store.getSyncStatus);

  return (
    <>
      <div className={`operator-bar sync-${sync.connection}`}>
        <span>
          {data.title} · {CONNECTION_LABEL[sync.connection]} · 마지막 기록 #{sync.lastSeq}
          {sync.pending > 0 && ` · 처리 중 ${sync.pending}`}
          {(startError ?? sync.lastError) && <strong className="sync-error"> · {startError ?? sync.lastError}</strong>}
        </span>
        <span className="operator-bar-actions">
          <a href={`../display/?session=${data.sessionId}`} target="somang-display" rel="noopener">공개 화면 열기 ↗</a>
          <button onClick={onSignOut}>로그아웃</button>
        </span>
      </div>
      <HostPanel store={store} ctx={data.ctx} />
      <DevicePanel store={store} ctx={data.ctx} />
    </>
  );
}
