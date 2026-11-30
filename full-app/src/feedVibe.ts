// Feed·Summary에서 바이브토크를 열 때의 깊이 전환. Full과 같은 것(detail/vibeTransition.ts)을 Feed의 모듈에 쓴다.
// 머리글의 칩(At·For·의도 칩 포함), 가장자리 빛, 카드 한 장씩, 핸들, 입력창과 버튼이 무작위로 물러난다.
import { RETURN_TO_FEED, emerge, recedeThese } from './detail/vibeTransition';

const PARTS = [
  'spotial-context .sp-group',
  'spotial-context .sp-row > .sp-pill', // At, For, 의도 칩은 묶음 밖에 있다.
  '.edge-wrap',
  '.feed-glow',
  '.scf-card-wrap',
  '.scf-handle-layer',
  '.sf-input .sf-field',
  '.sf-input button',
].join(', ');

const phone = document.querySelector<HTMLElement>('.phone');

if (phone) {
  // Feed가 감춰 둔 카드는 움직이지 않는다.
  const parts = () =>
    Array.from(phone.querySelectorAll<HTMLElement>(PARTS)).filter((part) => part.style.visibility !== 'hidden');
  // 아이폰은 큰 층의 흐림이 겹치면 끊긴다. 흐림은 가운데 카드와 작은 것에만 주고, 나머지는 크기와 옅기만 움직인다.
  const light = () => {
    const feed = phone.querySelector('spotial-card-feed') as
      | (Element & { activeIndex: number; cardNodes?: { wrap: Element }[] })
      | null;
    const front = feed?.cardNodes?.[feed.activeIndex]?.wrap;
    return (element: Element) =>
      element.matches('.edge-wrap, .feed-glow, .scf-handle-layer') ||
      (element.matches('.scf-card-wrap') && element !== front);
  };
  Object.assign(window, {
    spotialVibeDepth: {
      recede: () => recedeThese(phone, parts(), light()),
      emerge: (receding: Animation[]) => emerge(phone, receding, parts(), RETURN_TO_FEED, light()),
    },
  });
}
