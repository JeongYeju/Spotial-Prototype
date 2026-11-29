import { describe, expect, it } from 'vitest';
import label from './assets/spot-label.svg?raw';
import mark from './assets/spot-mark.svg?raw';
import ring from './assets/spot-ring.svg?raw';

// 아이폰 Safari는 SVG의 filter, mask를 낮은 해상도의 그림으로 만들고, crispEdges는 가장자리를 계단지게 한다.
describe('Spotial 로고', () => {
  it.each([mark, ring, label])('확대해도 선명하게 벡터로만 그린다', (svg) => {
    expect(svg).toContain('<path');
    expect(svg).not.toMatch(/<filter|<mask|crispEdges/);
  });
});
