import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { galleryChunk, galleryKind } from './compose';

const card = (id: string) => data.spotlights.find((spotlight) => spotlight.id === id)!;

describe('상세 갤러리', () => {
  it('상단 이미지는 대표 이미지부터 보여 준다', () => {
    const chunk = galleryChunk(card('sp_harbour'), 'hero');
    expect(chunk.saveIds[0]).toBe('sv_017');
    expect(chunk.saveIds).toHaveLength(7);
    expect(galleryKind(chunk)).toBe('hero');
  });

  it('Screenshots는 스크린샷 저장만 보여 준다', () => {
    const chunk = galleryChunk(card('sp_harbour'), 'screenshots');
    expect(chunk.saveIds).toEqual(['sv_013']);
    expect(galleryKind(chunk)).toBe('screenshots');
  });
});
