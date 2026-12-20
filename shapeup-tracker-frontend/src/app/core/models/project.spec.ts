import { isPitchComplete, pitchMoves } from './project';

describe('pitch lifecycle', () => {
  const targets = (...args: Parameters<typeof pitchMoves>) => pitchMoves(...args).map((m) => m.to);

  it('offers owners every move the backend allows', () => {
    expect(targets('SHAPING', 'OWNER')).toEqual(['PITCHED']);
    expect(targets('PITCHED', 'OWNER')).toEqual(['BET', 'SHELVED', 'SHAPING']);
    expect(targets('BET', 'OWNER')).toEqual(['SHIPPED']);
    expect(targets('SHIPPED', 'OWNER')).toEqual([]);
    expect(targets('SHELVED', 'OWNER')).toEqual(['SHAPING']);
  });

  it('leaves betting, shelving and shipping to owners', () => {
    expect(targets('PITCHED', 'EDITOR')).toEqual(['SHAPING']);
    expect(targets('BET', 'EDITOR')).toEqual([]);
    expect(targets('SHAPING', 'VIEWER')).toEqual([]);
    expect(targets('SHAPING', null)).toEqual([]);
  });

  it('needs every part written to be complete', () => {
    expect(isPitchComplete({ problem: 'p', solution: 's', rabbitHoles: 'r', noGos: 'n' })).toBe(true);
    expect(isPitchComplete({ problem: 'p', solution: 's', rabbitHoles: ' ', noGos: 'n' })).toBe(false);
  });
});
