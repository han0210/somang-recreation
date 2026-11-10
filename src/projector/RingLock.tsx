/**
 * 기계식 숫자 고리 자물쇠 (보기 전용 + 운영자 조작). ROOM 2 출구 자물쇠와 같은 그림·CSS(.sr-ring*)를 쓴다.
 * 판정은 서버 엔진이 한다 — 이 컴포넌트는 고리 숫자를 보여 주고 ▲▼ 클릭을 알릴 뿐이다.
 */
export function RingLock({ rings, open, wrong, onTurn, compact }: {
  rings: number[];
  open: boolean;
  wrong: boolean;
  onTurn?: (index: number, delta: 1 | -1) => void; // 운영자 화면에서만
  compact?: boolean;
}) {
  return (
    <div className={`sr-lock rl-lock${compact ? ' compact' : ''}${wrong ? ' wrong' : ''}${open ? ' open' : ''}`}>
      <div className="sr-shackle" />
      <div className="sr-lock-body">
        {rings.map((d, i) => (
          <div key={i} className="sr-ring">
            {onTurn && !open && <button type="button" className="sr-ring-btn" onClick={() => onTurn(i, 1)} aria-label={`고리 ${i + 1} 올리기`}>▲</button>}
            <div className="sr-ring-window">
              <span className="sr-ring-ghost">{(d + 9) % 10}</span>
              <span key={d} className="sr-ring-digit">{d}</span>
              <span className="sr-ring-ghost">{(d + 1) % 10}</span>
            </div>
            {onTurn && !open && <button type="button" className="sr-ring-btn" onClick={() => onTurn(i, -1)} aria-label={`고리 ${i + 1} 내리기`}>▼</button>}
          </div>
        ))}
      </div>
    </div>
  );
}
