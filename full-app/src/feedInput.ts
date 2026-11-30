// Feed·Summary의 하단 입력창에 입력하는 동안을 Full과 같게 만든다.
// - 입력창의 핸들: Full과 같은 모양과 시간(detail/handles.ts). 카드의 핸들은 옅어지고, 끝내면 감겨 돌아온다.
// - 입력 행의 자리: feed.css의 .is-typing(키보드 위에서는 보조 막대와 같은 너비).
// - 키보드 뒤의 어두운 그라디언트(feedShade.ts). 바닥의 흰 빛은 feed.css가 거둔다.
import { INPUT_MOTION, RETURN_MOTION, inputPose, leavingOpacity, linePath, type Row } from './detail/handles';
import { shadeImage } from './feedShade';
import { KEYBOARD_EVENT } from './keyboard';

const FOLLOW_MS = 700; // 입력창이 키보드를 따라 움직이는 동안 핸들도 따라 그린다(SharedHandles와 같음).
const SVG = 'http://www.w3.org/2000/svg';

const phone = document.querySelector<HTMLElement>('.phone');
const field = document.querySelector<HTMLInputElement>('.phone .sf-input input');

if (phone && field) {
  const shade = document.createElement('div');
  shade.className = 'feed-kb-shade';
  shade.setAttribute('aria-hidden', 'true');
  shade.style.backgroundImage = `url(${shadeImage()})`;
  phone.append(shade);

  const make = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string>, parent: Element) => {
    const element = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    parent.append(element);
    return element;
  };
  const svg = make('svg', { class: 'feed-input-handles', 'aria-hidden': 'true', preserveAspectRatio: 'none' }, phone);
  const sides = (['top', 'bottom'] as const).map((side) => {
    const id = `feed-input-fade-${side}`;
    const fade = make('linearGradient', { id, gradientUnits: 'userSpaceOnUse' }, svg);
    const stops = ['0', '0.6', '1'].map((offset) => make('stop', { offset, 'stop-color': '#fff' }, fade));
    const path = make('path', { stroke: `url(#${id})`, opacity: '0' }, svg);
    return { side, fade, tail: stops[0], path };
  });

  let progress = 0; // 0(평소)에서 1(입력 중)까지의 시간
  let held = 0; // 입력을 끝낸 순간까지 진행한 만큼
  let from = 0;
  let startedAt = 0;
  let followUntil = 0;
  let frame = 0;
  let typing = false;

  const cardHandles = () => document.querySelector<SVGElement>('.phone .scf-handle-layer');

  const row = (): Row | null => {
    const box = phone.getBoundingClientRect();
    const input = field.closest('.sf-field')?.getBoundingClientRect();
    const button = phone.querySelector('.sf-input button')?.getBoundingClientRect();
    if (!box.width || !input || !button) return null;
    const unit = box.width / 440;
    return {
      fieldLeft: (input.left - box.left) / unit,
      fieldTop: (input.top - box.top) / unit,
      buttonX: (button.left + button.width / 2 - box.left) / unit,
      centerY: (button.top + button.height / 2 - box.top) / unit,
    };
  };

  const draw = () => {
    const box = phone.getBoundingClientRect();
    if (!box.width) return;
    svg.setAttribute('viewBox', `0 0 440 ${(box.height / box.width) * 440}`);
    const place = progress > 0 ? row() : null;
    const layer = cardHandles();
    const left = held ? 1 - progress / held : 1; // 입력을 끝낸 뒤 지난 만큼
    for (const { side, fade, tail, path } of sides) {
      if (!place) {
        path.setAttribute('opacity', '0');
        continue;
      }
      const pose = inputPose(side, place, typing ? progress : held);
      const stroke = typing ? pose.input : { ...pose.input, opacity: pose.input.opacity * leavingOpacity(left) };
      const [start, end] = [stroke.points[0], stroke.points[stroke.points.length - 1]];
      path.setAttribute('d', linePath(stroke.points));
      path.setAttribute('stroke-width', String(stroke.width));
      path.setAttribute('opacity', String(stroke.opacity));
      fade.setAttribute('x1', String(start[0]));
      fade.setAttribute('y1', String(start[1]));
      fade.setAttribute('x2', String(end[0]));
      fade.setAttribute('y2', String(end[1]));
      tail.setAttribute('stop-opacity', String(stroke.tail));
      // 카드의 핸들은 제자리에서 옅어진다.
      if (typing && layer) layer.style.opacity = String(pose.screen);
    }
  };

  const step = (now: number) => {
    const to = typing ? 1 : 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = still ? 1 : Math.min(1, (now - startedAt) / (typing ? INPUT_MOTION.ms : RETURN_MOTION.ms));
    progress = t === 1 ? to : from + (to - from) * t;
    if (typing) held = progress;
    draw();
    frame = t < 1 || now < followUntil ? requestAnimationFrame(step) : 0;
  };

  const follow = () => {
    followUntil = performance.now() + FOLLOW_MS;
    if (!frame) frame = requestAnimationFrame(step);
  };

  const turn = (next: boolean) => {
    if (typing === next) return;
    typing = next;
    from = progress;
    startedAt = performance.now();
    phone.classList.toggle('is-typing', next);
    const layer = cardHandles();
    if (!next && layer) {
      // 카드의 핸들은 처음처럼 모서리를 따라 감기며 돌아온다.
      layer.style.opacity = '';
      (document.querySelector('spotial-card-feed') as (Element & { replayHandleIntro?: () => void }) | null)
        ?.replayHandleIntro?.();
    }
    follow();
  };

  field.addEventListener('focus', () => turn(true));
  field.addEventListener('blur', () => turn(false));
  window.addEventListener(KEYBOARD_EVENT, follow);
  window.addEventListener('resize', follow);
}
