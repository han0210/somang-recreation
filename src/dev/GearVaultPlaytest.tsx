import { useMemo, useState } from 'react';
import { confirm, initialVaultState, RECORDS, rotate, type VaultState, undoSnapshot } from './gearVaultModel';
import './gearVaultPlaytest.css';

function Gear({ teeth, size, angle, label }: { teeth: number; size: number; angle: number; label: string }) {
  const center = size / 2, radius = size * .41, toothR = size * .48;
  const points = useMemo(() => Array.from({ length: teeth * 2 }, (_, i) => {
    const a = (Math.PI * 2 * i / (teeth * 2)) - Math.PI / 2;
    const r = i % 2 === 0 ? toothR : radius;
    return `${center + Math.cos(a) * r},${center + Math.sin(a) * r}`;
  }).join(' '), [teeth, size]);
  return <svg className="gv-gear" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label={`${label} ${teeth}톱니`}>
    <g transform={`rotate(${angle} ${center} ${center})`}>
      <polygon points={points} fill="#72502d" stroke="#d5ae69" strokeWidth="3" />
      <circle cx={center} cy={center} r={radius * .78} fill="#302216" stroke="#bd9353" strokeWidth="5" />
      {Array.from({ length: teeth }, (_, i) => <g key={i} transform={`rotate(${i * 360 / teeth} ${center} ${center})`}>
        <line x1={center} y1={center - radius * .61} x2={center} y2={center - radius * .77} stroke={i % 2 === 0 ? '#f2d18c' : '#ac7e43'} strokeWidth={Math.max(2, size / 90)} />
        {i % Math.ceil(teeth / (teeth === 24 ? 12 : 6)) === 0 && <text x={center} y={center - radius * .48} textAnchor="middle" fill="#fff0cf" fontSize={size * .065} fontWeight="bold">{Math.round(i * 360 / teeth)}</text>}
      </g>)}
      <circle cx={center} cy={center} r={radius * .18} fill="#d6ad6e" stroke="#24190f" strokeWidth="4" />
      <path d={`M ${center} ${center - radius * .32} l ${-size*.055} ${size*.1} h ${size*.11} z`} fill="#ffe3a4" />
    </g>
  </svg>;
}

export function GearVaultPlaytest() {
  const [state, setState] = useState<VaultState>(initialVaultState);
  const [history, setHistory] = useState<VaultState[]>([]);
  const [debug, setDebug] = useState(false);
  const action = (next: VaultState) => { setHistory((h) => [...h, state]); setState(next); };
  const record = state.record < 2 ? RECORDS[state.record as 0 | 1] : null;
  const nextMove = record?.moves[state.checkpoint] ?? 0;
  const active = state.record === 0 ? '기록 A' : state.record === 1 ? '기록 B' : '완료';
  const undo = () => { const result = undoSnapshot(state, history); setState(result.state); setHistory(result.history); };
  const reset = () => { setState(initialVaultState()); setHistory([]); };
  const teethTip = '회전 단위: 큰 기어 1톱니 = 15°, 작은 기어는 반대 방향 30°';
  return <main className="gear-vault">
    <header className="gv-top"><div><small>PATIENCE OF HOPE · ROOM 3 PLAYTEST</small><h1>기계 금고</h1><p>두 기록을 살피고, 맞물린 기어와 잠금핀이 요구하는 조작을 찾아보세요.</p></div><button className="gv-ghost" onClick={() => setDebug(!debug)}>{debug ? '테스트 패널 숨기기' : '테스트 패널 보기'}</button></header>
    {!state.unlocked && <section className="gv-records" aria-label="기록 단서">
      <article className={state.record === 0 ? 'active' : state.latches[3] ? 'done' : ''}><span>기록 A · 소망의 기록</span><strong>1 · 2 · 1 · 3</strong><small>{state.latches[3] ? '잠금핀 체결' : state.record === 0 ? '현재 활성 기록' : '아직 잠기지 않음'}</small><div className="gv-latches" aria-label="기록 A 체크포인트 잠금핀">{[0,1,2,3].map((i) => <i key={i} data-set={state.latches[i]} data-current={state.record === 0 && state.checkpoint === i} aria-label={`A-${i + 1} ${state.latches[i] ? '체결' : '대기'}`}>{i + 1}</i>)}</div></article>
      <article className={state.record === 1 ? 'active' : state.latches[7] ? 'done' : ''}><span>기록 B · 시작의 기록</span><strong>1 · 1 · 2 · 1</strong><small>{state.latches[7] ? '잠금핀 체결' : state.record === 1 ? '현재 활성 기록 · 역방향 각인' : '역방향 기록 · A 해제 후 작동'}</small><div className="gv-latches" aria-label="기록 B 체크포인트 잠금핀">{[4,5,6,7].map((i) => <i key={i} data-set={state.latches[i]} data-current={state.record === 1 && state.checkpoint === i - 4} aria-label={`B-${i - 3} ${state.latches[i] ? '체결' : '대기'}`}>{i - 3}</i>)}</div></article>
    </section>}
    <section className={`gv-machine ${state.unlocked ? 'opened' : ''}`}>
      <div className="gv-gears" title={teethTip}>
        <div className="gv-large-wrap"><Gear teeth={24} size={300} angle={state.large * 15} label="큰 기어" /><span className="gv-gear-label">큰 기어 · 24T</span></div>
        <div className="gv-small-wrap"><Gear teeth={12} size={190} angle={-state.large * 30} label="작은 기어" /><span className="gv-gear-label">작은 기어 · 12T</span></div>
        <div className="gv-pin gv-pin-a" data-set={state.latches[3]}>A</div><div className="gv-pin gv-pin-b" data-set={state.latches[7]}>B</div>
        {state.unlocked && <div className="gv-open-banner">금고 개방</div>}
      </div>
      <div className="gv-readouts"><div><small>큰 기어 위치</small><strong>{state.large} <i>/ 24톱니</i></strong><small>{state.large * 15}°</small></div><div><small>작은 기어 위치</small><strong>{state.small} <i>/ 12톱니</i></strong><small>{state.small * 30}°</small></div></div>
      <div className="gv-mechanic-note">{teethTip}. 큰 기어 +방향이면 작은 기어는 −방향입니다.</div>
    </section>
    {!state.unlocked ? <section className="gv-controls">
      <div className="gv-progress"><span>{active}</span><strong>{record ? `체크포인트 ${state.checkpoint + 1} / 4` : '모든 잠금 완료'}</strong><span>현재 이동 구간 {state.segment.length ? `${state.segment.filter((x) => x > 0).length ? '+' : ''}${state.segment.reduce((a, b) => a + b, 0)}톱니 · ${state.segment.length}회 조작` : '없음'}</span></div>
      <div className="gv-buttons"><button onClick={() => action(rotate(state, -1))} aria-label="반시계 방향 한 톱니">◀ 반시계 −1톱니</button><button onClick={() => action(rotate(state, 1))} aria-label="시계 방향 한 톱니">시계 +1톱니 ▶</button><button className="confirm" onClick={() => action(confirm(state))}>잠금핀 확인</button></div>
      <div className="gv-secondary"><button onClick={undo} disabled={!history.length}>마지막 동작 되돌리기</button><button onClick={reset}>처음부터 초기화</button></div>
      <p className="gv-feedback" role="status">{state.lastError || '회전 구간을 마친 뒤 잠금핀 확인으로 기계의 판정을 받으세요.'}</p>
      <p className="gv-active-hint">한 구간 안에서 방향을 바꾸면 확인이 거부됩니다. 기어 위치는 그대로 남고 이동 구간만 다시 측정합니다.</p>
    </section> : <section className="gv-invitation"><div className="gv-hope">HOPE</div><h2>11월 21일 — 소망부 마지막 교제</h2><p>우리의 첫 만남은 지나갔지만,<br/>마지막 추억은 아직 만들어지지 않았습니다.</p><strong>21일, 우리 모두 꼭 함께해요!</strong><button onClick={reset}>다시 플레이하기</button></section>}
    {debug && <aside className="gv-debug"><h2>운영자 테스트 패널</h2><div className="gv-debug-grid"><span>큰/작은 기어</span><b>{state.large}/24 · {state.small}/12</b><span>회전 방향</span><b>{state.segment.length ? state.segment.at(-1)! > 0 ? '시계' : '반시계' : '정지'}</b><span>활성 기록 · 체크포인트</span><b>{active} · {record ? `${state.checkpoint + 1}/4` : '완료'}</b><span>이번 구간 입력</span><b>{JSON.stringify(state.segment)}</b><span>예상 다음 이동</span><b>{record ? `${nextMove > 0 ? '+' : ''}${nextMove}톱니 → 위치 ${record.id === 'A' ? [1,3,4,7][state.checkpoint] : [6,5,3,2][state.checkpoint]}` : '없음'}</b><span>완료 래치</span><b>{state.latches.map((v, i) => v ? `${i < 4 ? 'A' : 'B'}${i % 4 + 1}` : '').filter(Boolean).join(', ') || '없음'}</b><span>총 톱니 조작 수</span><b>{state.rotationCount}</b><span>퍼즐 상태</span><b>{state.unlocked ? '초대장 공개' : '진행 중'}</b><span>최근 판정 사유</span><b>{state.debugReason || state.lastError || '대기'}</b></div><small>참가자 화면용으로 패널을 숨길 수 있습니다. 디버그에는 풀이 진행 정보가 표시됩니다.</small></aside>}
    <footer>독립 플레이테스트 · 기존 ROOM 3 규칙과 동기화하지 않음</footer>
  </main>;
}
