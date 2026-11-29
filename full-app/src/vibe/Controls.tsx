import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { cubicBezier } from '../detail/ease';
import { KEYBOARD_EVENT, KEYBOARD_MOTION, KEYBOARD_SIDE } from '../keyboard';
import markIcon from './assets/spot-mark.svg';
import { choreograph, REST, type Frame } from './choreography';
import { controlsPath, extraWidth, ROW, widened, type Shape } from './goo';
import { SendMark } from './SendMark';

const widenEase = cubicBezier(...KEYBOARD_MOTION.ease); // 줄이 키보드를 따라 올라가는 것과 같은 곡선

export type ControlsLayout = 'solo' | 'split' | 'triple';

// 피그마 "선택지" 행(폭 370, 높이 46) 안의 좌표. L·R은 입력창의 양 끝, P·M은 일시정지와 마이크의 중심.
const LAYOUTS: Record<ControlsLayout, Shape> = {
  solo: { L: 162, R: 208, P: 185, M: 185 },
  split: { L: 0, R: 316, P: 293, M: 347 },
  triple: { L: 0, R: 262, P: 293, M: 347 },
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

type Props = {
  layout: ControlsLayout;
  hidden: boolean;
  listening: boolean;
  pace?: number; // 움직이는 시간에 곱하는 값(인트로의 빠르기)
  inputRef: RefObject<HTMLInputElement | null>;
  draft: string;
  onDraft: (value: string) => void;
  onSubmit: () => void;
  onPause: () => void;
  onMic: () => void;
};

export function Controls({ layout, hidden, listening, pace = 1, inputRef, draft, onDraft, onSubmit, onPause, onMic }: Props) {
  const shape = useRef<Frame>({ ...LAYOUTS[layout], ...REST });
  const frame = useRef(0);
  const fill = useRef<SVGPathElement>(null);
  const gradient = useRef<SVGLinearGradientElement>(null);
  const inputStop = useRef<SVGStopElement>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const pause = useRef<HTMLButtonElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const wide = useRef(0); // 키보드를 따라 넓어진 정도(0~1)
  const solo = useRef(layout === 'solo');
  solo.current = layout === 'solo';

  const draw = () => {
    const { height, snap, link, blur } = shape.current;
    const host = row.current?.parentElement;
    const extra = host ? extraWidth(host.clientWidth / 440, KEYBOARD_SIDE) * wide.current : 0;
    const now = widened(shape.current, solo.current, extra);
    const { L, R, P, M } = now;
    const filter = blur > 0.05 ? `blur(${blur}px)` : '';
    const unit = (value: number) => `calc(${value} * var(--u))`;
    if (row.current) row.current.style.width = unit(ROW + extra);
    fill.current?.ownerSVGElement?.setAttribute('viewBox', `0 0 ${ROW + extra} 46`);
    fill.current?.setAttribute('d', controlsPath(now, snap, link));
    // 배경만 세로로 가늘어지거나 부푼다(중심 y=23).
    fill.current?.setAttribute('transform', `translate(0 ${23 * (1 - height)}) scale(1 ${height})`);
    // 입력창은 흰색 70%, 버튼은 30%. 갈라지는 자리에서 자연스럽게 이어지게 한다.
    inputStop.current?.setAttribute('stop-opacity', String(0.3 + 0.4 * clamp((R - L - 46) / 200)));
    gradient.current?.setAttribute('x1', String(R - 4));
    gradient.current?.setAttribute('x2', String(R + 12));

    if (field.current) {
      field.current.style.left = unit(L);
      field.current.style.width = unit(R - L);
      field.current.style.opacity = String(clamp((R - L - 120) / 130));
      field.current.style.filter = filter;
    }
    if (mic.current) {
      mic.current.style.left = unit(M - 23);
      mic.current.style.filter = filter;
    }
    if (pause.current) {
      // 입력창 밖으로 드러난 만큼 아이콘이 초점이 맞는다.
      const shown = clamp((P + 23 - R - 24) / 28);
      pause.current.style.left = unit(P - 23);
      pause.current.style.opacity = String(shown);
      const soft = Math.max(blur, (1 - shown) * 5);
      pause.current.style.filter = soft > 0.05 ? `blur(${soft}px)` : '';
    }
  };

  const latest = useRef(draw);
  latest.current = draw;
  useLayoutEffect(draw);

  // 키보드가 올라오면 좌우로 넓어지고, 내려가면 돌아온다.
  useEffect(() => {
    let frame = 0;
    let target = 0;
    const follow = () => {
      const to = document.documentElement.hasAttribute('data-keyboard') ? 1 : 0;
      if (to === target) return;
      target = to;
      cancelAnimationFrame(frame);
      const from = wide.current;
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // 올라올 때에는 키보드처럼 한 박 늦게 출발한다.
      const start = performance.now() + (to ? KEYBOARD_MOTION.delay : 0);
      const step = (now: number) => {
        const t = instant ? 1 : Math.min(1, Math.max(0, (now - start) / KEYBOARD_MOTION.ms));
        wide.current = t === 1 ? to : from + (to - from) * widenEase(t);
        latest.current();
        if (t < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };
    follow();
    window.addEventListener(KEYBOARD_EVENT, follow);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(KEYBOARD_EVENT, follow);
    };
  }, []);

  useEffect(() => {
    const from: Shape = { ...shape.current };
    const to = LAYOUTS[layout];
    const motion = choreograph(from, to);
    const duration = motion.duration * pace;
    const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // 이미 목표 모양이면 움직이지 않는다.
    if ((['L', 'R', 'P', 'M'] as const).every((key) => from[key] === to[key])) return;
    const start = performance.now();

    const step = (now: number) => {
      const t = instant ? duration : now - start;
      const done = t >= duration;
      shape.current = done ? { ...to, ...REST } : motion.at(t / pace);
      draw();
      frame.current = done ? 0 : requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [layout]);

  const expanded = layout !== 'solo';
  // 쓴 글이 있으면 마이크 버튼이 보내기 버튼이 된다. 지우거나 듣는 동안에는 마이크다.
  const ready = expanded && !hidden && Boolean(draft.trim());

  return (
    <div ref={row} className="vt-controls" data-layout={layout} data-hidden={hidden || undefined} data-listening={listening || undefined}>
      <svg className="vt-controls-shape" viewBox={`0 0 ${ROW} 46`} aria-hidden="true">
        <linearGradient ref={gradient} id="vt-controls-fill" gradientUnits="userSpaceOnUse">
          <stop ref={inputStop} offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.3" />
        </linearGradient>
        <path ref={fill} fill="url(#vt-controls-fill)" />
      </svg>

      <input
        ref={(element) => {
          field.current = element;
          inputRef.current = element;
        }}
        className="vt-field"
        value={draft}
        placeholder="Ask Spotial anything..."
        aria-label="Ask Spotial anything"
        enterKeyHint="send"
        disabled={!expanded || hidden}
        onChange={(event) => onDraft(event.target.value)}
        onKeyDown={(event) => {
          // 한글 조합 중의 Enter는 글자 확정이므로 보내지 않는다.
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) onSubmit();
        }}
      />

      <button
        ref={pause}
        type="button"
        className="vt-pause"
        aria-label="Pause"
        disabled={layout !== 'triple' || hidden}
        onClick={onPause}
      >
        <span />
        <span />
      </button>

      <button
        ref={mic}
        type="button"
        className="vt-mic"
        aria-label={ready ? 'Send' : listening ? 'Stop listening' : 'Start voice input'}
        data-send={ready || undefined}
        disabled={hidden}
        // 보낼 때에는 누르는 순간 입력창이 초점을 잃지 않게 한다. 잃으면 키보드가 내려가며 버튼이 손끝에서 벗어난다.
        onPointerDown={(event) => ready && event.preventDefault()}
        onMouseDown={(event) => ready && event.preventDefault()}
        onClick={ready ? onSubmit : onMic}
      >
        {listening ? (
          // 로고 모양은 고정하고, 그 안의 각도 그라디언트만 돈다.
          <span className="vt-mic-listening">
            <span />
          </span>
        ) : (
          <>
            <img className="vt-mic-idle" src={markIcon} alt="" />
            <SendMark />
          </>
        )}
      </button>
    </div>
  );
}
