/**
 * 운영자 전용: QR로 연결된 참가자 휴대폰 목록과 정정(연결 해제 + 하차).
 * 잘못된 사람이 탑승했거나 휴대폰을 바꿔야 할 때 사용한다. 해제 후 참가자는 다시 QR로 탑승할 수 있다.
 */
import { useState, useSyncExternalStore } from 'react';
import type { GameContext } from '../game/types';
import type { RemoteHostStore } from './remoteHostStore';

export function DevicePanel({ store, ctx }: { store: RemoteHostStore; ctx: GameContext }) {
  useSyncExternalStore(store.subscribe, store.getSyncStatus);
  const devices = store.getDevices();
  const state = store.getState();
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const connected = ctx.participants.filter((p) => devices[p.id]);

  const release = async (id: string, name: string) => {
    setConfirming(null);
    const r = await store.releaseParticipant(id);
    setMessage(r.ok ? `${name}: 휴대폰 연결을 해제하고 하차 처리했습니다.` : r.error);
  };

  return (
    <section className="device-panel">
      <h2>QR 탑승 휴대폰 {connected.length} / {ctx.participants.length}</h2>
      {message && <p className="hint">{message}</p>}
      {connected.length === 0 ? <p className="hint">아직 QR로 탑승한 참가자가 없습니다.</p> : (
        <ul>
          {connected.map((p) => (
            <li key={p.id}>
              <span>{p.displayName ?? p.name}{state.boarded[p.id] ? '' : ' (하차 상태)'}</span>
              {confirming === p.id ? (
                <>
                  <button className="danger" onClick={() => void release(p.id, p.displayName ?? p.name)}>연결 해제 + 하차</button>
                  <button onClick={() => setConfirming(null)}>취소</button>
                </>
              ) : (
                <button onClick={() => setConfirming(p.id)}>잘못된 등록 정정</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
