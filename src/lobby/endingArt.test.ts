import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLACE } from './assets/lobbyArt';
import { BANNER_BOX, ENDING_BACKGROUND_SIZE, ENDING_BACKGROUND_URL } from './endingArt';

describe('Christmas ending plaza art contract', () => {
  it('ships the expected 1672×941 background asset', () => {
    const png = readFileSync(resolve('public', ENDING_BACKGROUND_URL.replace(/^\//, '')));
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(ENDING_BACKGROUND_SIZE.width);
    expect(png.readUInt32BE(20)).toBe(ENDING_BACKGROUND_SIZE.height);
  });

  it('keeps the invitation above the participant movement band', () => {
    expect(BANNER_BOX.x).toBeGreaterThanOrEqual(0);
    expect(BANNER_BOX.x + BANNER_BOX.w).toBeLessThanOrEqual(ENDING_BACKGROUND_SIZE.width);
    expect(BANNER_BOX.y).toBeGreaterThanOrEqual(0);
    expect(BANNER_BOX.y + BANNER_BOX.h).toBeLessThan(PLACE.walkY - 200);
  });
});
