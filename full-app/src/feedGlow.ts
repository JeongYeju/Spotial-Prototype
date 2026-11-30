// Feed·Summary·Full이 함께 쓰는 바닥의 흰 빛. Feed가 한 겹만 띄우고, 안에서 열리는 Full은 제 빛을 그리지 않는다.
// 모양은 Full과 같은 그림(detail/glowShape.ts)이고, 자리와 브리딩은 feed.css의 .feed-glow가 정한다.
import { glowImage } from './detail/glowShape';
import { COLORS } from './detail/theme';

const phone = document.querySelector('.phone');

if (phone) {
  const { image, tail } = glowImage(COLORS.glow);
  const glow = document.createElement('div');
  glow.className = 'feed-glow';
  glow.setAttribute('aria-hidden', 'true');
  glow.style.backgroundImage = `url(${image})`;
  glow.style.setProperty('--glow-tail', `url(${tail})`);
  phone.prepend(glow);

  // 키보드가 올라오면 함께 올라간다. Feed의 입력창과 안에서 열린 Full의 입력창 어느 쪽이든 따른다.
  const frame = document.querySelector<HTMLIFrameElement>('#full-frame');
  const height = (root?: HTMLElement | null) =>
    root?.hasAttribute('data-keyboard') ? parseFloat(root.style.getPropertyValue('--keyboard')) || 0 : 0;
  const follow = () => {
    const inner = frame?.contentDocument?.documentElement;
    glow.style.setProperty('--lift', `${Math.max(height(document.documentElement), height(inner))}px`);
  };
  const watch = (root: HTMLElement) =>
    new MutationObserver(follow).observe(root, { attributes: true, attributeFilter: ['data-keyboard', 'style'] });
  watch(document.documentElement);
  const watchFrame = () => {
    const inner = frame?.contentDocument?.documentElement;
    if (inner) watch(inner);
    follow();
  };
  frame?.addEventListener('load', watchFrame);
  watchFrame();
}
