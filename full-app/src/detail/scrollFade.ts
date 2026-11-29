// 위쪽 디졸브의 진하기. Figma의 스크롤 화면(103:95)은 제목이 y166에서 y18까지 148 올라간 상태에서 가장 진하다.
const START = 8; // 살짝 건드린 정도로는 어두워지지 않는다.
const FULL = 148;

// scrolled: 440폭 단위로 환산한 스크롤 거리.
export function topFade(scrolled: number) {
  const t = Math.min(1, Math.max(0, (scrolled - START) / (FULL - START)));
  return t * t * (3 - 2 * t);
}
