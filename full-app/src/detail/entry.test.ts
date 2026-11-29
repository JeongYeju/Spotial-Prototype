import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { entryOf } from './entry';

describe('처음 열리는 모습', () => {
  it.each(['/', '/vibe', '/vibe/'])('%s는 바이브토크부터 시작한다', (path) => {
    expect(entryOf(path, '').startsWithVibe).toBe(true);
  });

  it('바이브토크 뒤의 Spotlight는 지도에서 들어온 맥락의 것이라, 듣는 맥락도 그대로다', () => {
    const { card } = entryOf('/vibe', '');
    expect(card.id).toBe(data.entryContexts.maps.spotlightId);
    expect(card.intents).toEqual(data.entryContexts.maps.context.for);
  });

  it('/full은 Spotlight부터 시작하고 ?id=로 고를 수 있다', () => {
    expect(entryOf('/full', '')).toMatchObject({ startsWithVibe: false, card: { id: 'sp_harbour' } });
    expect(entryOf('/full/', '?id=sp_eat').card.id).toBe('sp_eat');
    expect(entryOf('/full', '?id=nothing').card.id).toBe('sp_harbour');
  });
});
