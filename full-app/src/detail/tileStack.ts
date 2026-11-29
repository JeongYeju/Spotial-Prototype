// 타일 안에서 옆으로 넘기기(아이폰 위젯 스택). 넘기는 동안 카드가 살짝 줄어 뒤의 바탕이 드러나고,
// 다음 카드가 간격을 두고 따라온 뒤 제자리에 앉으며 다시 타일을 채운다. 모양은 SpotlightFull.css의 .sf-stack.
export const SWIPE = {
  slop: 6, // 이만큼 옆으로 움직이면 넘기기로 본다(px).
  far: 0.28, // 타일 폭의 이 비율을 넘겨 놓으면 넘어간다.
  fast: 0.35, // 또는 이보다 빠르게 튕기면(px/ms)
  edge: 0.3, // 첫 쪽과 끝 쪽에서는 손가락의 이만큼만 따라간다.
  settleMs: 260, // 놓은 뒤 카드가 제자리에 앉는 동안. 그 뒤에 다시 커진다.
  clickMs: 400, // 넘긴 직후의 누르기는 버린다.
};

const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, value));

// 손가락이 간 만큼(dx)과 놓는 순간의 속도로 갈 쪽을 정한다. 한 번에 한 쪽만 넘어간다.
export function landing(index: number, count: number, dx: number, velocity: number, width: number) {
  const flicked = Math.abs(velocity) > SWIPE.fast && Math.sign(velocity) === Math.sign(dx);
  if (!dx || (Math.abs(dx) < width * SWIPE.far && !flicked)) return index;
  return clamp(index - Math.sign(dx), count);
}

// 끝에서는 덜 따라간다.
export const follow = (index: number, count: number, dx: number) =>
  (index === 0 && dx > 0) || (index === count - 1 && dx < 0) ? dx * SWIPE.edge : dx;

// 넘기는 동안의 점: 지금 화면 가운데에 가까운 쪽
export const nearest = (index: number, count: number, dx: number, width: number) =>
  clamp(index - Math.round(dx / width), count);
