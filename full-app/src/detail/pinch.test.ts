import { describe, expect, it } from 'vitest';
import { boxAt, pinchOf, pinchTracker, type Pinch, type Point } from './pinch';

const apart = (distance: number): Point[] => [
  { x: 200 - distance / 2, y: 400 },
  { x: 200 + distance / 2, y: 400 },
];

describe('벌리기와 오므리기', () => {
  it('처음 간격의 1.25배면 확대, 0.8배면 축소', () => {
    expect(pinchOf(120, 150)).toBe('spread');
    expect(pinchOf(150, 120)).toBe('squeeze');
    expect(pinchOf(120, 140)).toBeNull();
  });

  it('두 손가락이 거의 움직이지 않았으면 아니다', () => {
    expect(pinchOf(40, 60)).toBeNull();
  });
});

describe('한 번의 동작', () => {
  const record = () => {
    const seen: [Pinch, Point][] = [];
    return { seen, track: pinchTracker((kind, at) => seen.push([kind, at])) };
  };

  it('한 번만 알리고, 처음 댄 가운데를 함께 준다', () => {
    const { seen, track } = record();
    [100, 140, 200, 60].forEach((distance) => track(apart(distance)));
    expect(seen).toEqual([['spread', { x: 200, y: 400 }]]);
  });

  it('한 손가락만 남아도 끝난 것이 아니고, 모두 떼면 다시 알린다', () => {
    const { seen, track } = record();
    track(apart(100));
    track(apart(140));
    track(apart(140).slice(0, 1));
    track(apart(200));
    track(apart(100));
    expect(seen).toHaveLength(1);
    track([]);
    track(apart(200));
    track(apart(100));
    expect(seen.map(([kind]) => kind)).toEqual(['spread', 'squeeze']);
  });

  it('한 손가락 움직임은 무시한다', () => {
    const { seen, track } = record();
    track([{ x: 0, y: 0 }]);
    track([{ x: 300, y: 300 }]);
    expect(seen).toEqual([]);
  });
});

describe('벌린 자리의 타일', () => {
  const boxes = [
    { left: 0, top: 0, right: 100, bottom: 100 },
    { left: 110, top: 0, right: 210, bottom: 100 },
  ];

  it('안이면 그 타일', () => {
    expect(boxAt(boxes, { x: 150, y: 50 })).toBe(1);
  });

  it('틈이면 가까운 타일', () => {
    expect(boxAt(boxes, { x: 103, y: 50 })).toBe(0);
    expect(boxAt(boxes, { x: 108, y: 50 })).toBe(1);
  });

  it('멀면 없음', () => {
    expect(boxAt(boxes, { x: 400, y: 400 })).toBe(-1);
  });
});
