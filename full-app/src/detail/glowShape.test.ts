import { describe, expect, it } from 'vitest';
import { glowGrid, topEdge } from './glowShape';

const { columns, rows, step, values } = glowGrid();
const at = (x: number, y: number) => values[Math.floor(y / step) * columns + Math.floor(x / step)];

describe('바닥의 흰 빛', () => {
  it('Figma의 비대칭 윗변을 따른다', () => {
    expect(topEdge(0)).toBeCloseTo(45.356, 1);
    expect(topEdge(319.834)).toBeCloseTo(119.679, 1);
    expect(topEdge(640.82)).toBeCloseTo(0, 1);
    expect(at(120, 120)).toBeGreaterThan(at(520, 90));
    expect(Math.abs(at(160, 130) - at(480, 130))).toBeGreaterThan(0.01);
  });

  it('선처럼 보이는 급한 밝기 변화가 없다', () => {
    let steepest = 0;
    for (let row = 1; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const change = Math.abs(values[row * columns + column] - values[(row - 1) * columns + column]);
        steepest = Math.max(steepest, change / step);
      }
    }
    // 1단위(약 3px)에 밝기가 2%보다 크게 뛰지 않는다.
    expect(steepest).toBeLessThan(0.02);
  });

  it('이미지의 위 끝에 선이 남지 않는다', () => {
    // 8비트에서 한 단계도 안 되는 밝기
    for (let x = 0; x < 640; x += 10) expect(at(x, 6)).toBeLessThan(0.5 / 255);
  });

  it('위쪽은 비어 있고 아래로 갈수록 밝다', () => {
    expect(at(320, 4)).toBeLessThan(0.002);
    expect(at(320, 184)).toBeGreaterThan(0.5);
  });
});
