/**
 * 운영자 참가자 카드의 상태 구분 (2026-11-10 버그 수정).
 * 근거: participant-join의 두 단계 — confirm(본인 확인 → 휴대폰 연결 · 로비) / enter(포털 입장하기 → BOARD).
 * 예전 카드는 boarded만 보고 '미입장'이라 써서, 로비에 들어와 움직이는 사람도 접속하지 않은 사람처럼 보였다.
 */
import { describe, expect, it } from 'vitest';
import { participantStatus, PARTICIPANT_STATUS_LABEL, summarizeParticipants } from './participantStatus';

describe('participantStatus', () => {
  it('휴대폰 연결도 입장도 없으면 미접속', () => {
    expect(participantStatus({ boarded: false, connected: false })).toBe('absent');
  });
  it('QR 본인 확인으로 휴대폰이 연결됐지만 포털 입장 전이면 로비', () => {
    expect(participantStatus({ boarded: false, connected: true })).toBe('lobby');
  });
  it('포털로 입장(BOARD)했으면 입장 — 휴대폰 연결 여부와 무관 (운영자 수동 입장 포함)', () => {
    expect(participantStatus({ boarded: true, connected: true })).toBe('entered');
    expect(participantStatus({ boarded: true, connected: false })).toBe('entered');
  });
  it('휴대폰 목록을 모르는 로컬 모드(connected 없음)는 기존처럼 미입장 / 입장 두 가지', () => {
    expect(participantStatus({ boarded: false })).toBe('notEntered');
    expect(participantStatus({ boarded: true })).toBe('entered');
  });
  it('라벨: 로비는 아직 포털 입장 전임을 드러낸다', () => {
    expect(PARTICIPANT_STATUS_LABEL.absent).toBe('미접속');
    expect(PARTICIPANT_STATUS_LABEL.lobby).toBe('로비 · 포털 입장 전');
    expect(PARTICIPANT_STATUS_LABEL.notEntered).toBe('미입장');
  });
});

describe('summarizeParticipants', () => {
  const ids = ['p1', 'p2', 'p3', 'p4'];
  it('연결(로비 + 입장한 연결 기기)과 입장을 따로 센다', () => {
    const s = summarizeParticipants(ids, { p2: true, p4: true }, { p1: 't', p2: 't' });
    expect(s).toEqual({ total: 4, connected: 2, lobby: 1, entered: 2 });
  });
  it('이 세션 명단에 없는 참가자(다른 세션·옛 기록)는 세지 않는다', () => {
    const s = summarizeParticipants(ids, { zz: true }, { other: 't', p3: 't' });
    expect(s).toEqual({ total: 4, connected: 1, lobby: 1, entered: 0 });
  });
  it('휴대폰 목록이 없으면(로컬 모드) 연결 수는 null', () => {
    expect(summarizeParticipants(ids, { p1: true }, undefined)).toEqual({ total: 4, connected: null, lobby: null, entered: 1 });
  });
});
