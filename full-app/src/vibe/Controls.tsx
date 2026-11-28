import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import markIcon from './assets/spot-mark.svg';
import { choreograph, REST, type Frame } from './choreography';
import { controlsPath, type Shape } from './goo';

export type ControlsLayout = 'solo' | 'split' | 'triple';

// 피그마 "선택지" 행(폭 359, 높이 46) 안의 좌표. L·R은 입력창의 양 끝, P·M은 일시정지와 마이크의 중심.
const LAYOUTS: Record<ControlsLayout, Shape> = {
  solo: { L: 156.5, R: 202.5, P: 179.5, M: 179.5 },
  split: { L: 0, R: 305, P: 282, M: 336 },
  triple: { L: 0, R: 251, P: 282, M: 336 },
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

  const draw = () => {
    const { L, R, P, M, height, snap, link, blur } = shape.current;
    const filter = blur > 0.05 ? `blur(${blur}px)` : '';
    const unit = (value: number) => `calc(${value} * var(--u))`;
    fill.current?.setAttribute('d', controlsPath(shape.current, snap, link));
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

  useLayoutEffect(draw);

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

  return (
    <div className="vt-controls" data-layout={layout} data-hidden={hidden || undefined} data-listening={listening || undefined}>
      <svg className="vt-controls-shape" viewBox="0 0 359 46" aria-hidden="true">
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
        aria-label={listening ? 'Stop listening' : 'Start voice input'}
        disabled={hidden}
        onClick={onMic}
      >
        {listening ? (
          // 로고 모양은 고정하고, 그 안의 각도 그라디언트만 돈다.
          <span className="vt-mic-listening">
            <span />
          </span>
        ) : (
          <img className="vt-mic-idle" src={markIcon} alt="" />
        )}
      </button>
    </div>
  );
}
