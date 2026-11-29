import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { SwapText } from '../vibe/Rise';
import { SendMark } from '../vibe/SendMark';
import markIcon from '../vibe/assets/spot-mark.svg';
import { fieldHeight, fieldPath, LINES, scrollThumb } from './inputShape';
import { themeVars } from './theme';

type Props = {
  placeholder: string;
  wide: boolean; // Full은 왼쪽 핸들 때문에 8 짧고(317), 상세 화면은 325
  morphMs: number; // 폭이 바뀌는 시간(화면 전환과 같게)
  theme: string;
  hidden?: boolean; // 원본 화면에서는 입력 행이 비킨다.
  onSubmit: (text: string) => void;
  onOpenVibe: () => void;
  onTyping: (typing: boolean) => void; // 입력창에 들어오고 나갈 때
  onLines: (lines: number) => void; // 입력창의 줄 수가 바뀔 때
};

// 모든 화면이 함께 쓰는 하단 입력 행(Figma 72:1068). 화면이 바뀌면 폭이 이어지고 안내 문구가 갈아 올라온다.
// 글이 길어지면 위로 자라고(135:1286), 다섯 줄을 넘으면 안에서 스크롤한다.
export function InputRow({ placeholder, wide, morphMs, theme, hidden = false, onSubmit, onOpenVibe, onTyping, onLines }: Props) {
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const [lines, setLines] = useState(1);
  const bar = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLLabelElement>(null);
  const shape = useRef<HTMLSpanElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const measure = useRef<HTMLSpanElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const type = (next: boolean) => {
    setTyping(next);
    onTyping(next);
  };
  // 쓴 글이 있으면 로고 버튼이 보내기 버튼이 된다. 지우면 바이브토크로 돌아온다.
  const ready = Boolean(draft.trim());
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    onSubmit(text);
    setDraft('');
    area.current?.blur(); // 보낸 뒤에는 키보드를 내려, 답과 타일을 넓게 보인다.
  };
  useEffect(() => setDraft(''), [placeholder]);
  useEffect(() => {
    if (hidden) area.current?.blur();
  }, [hidden]);

  // 입력창과 같은 폭의 보이지 않는 글로 줄 수를 센다. 글이나 폭이 바뀌면 다시 센다.
  useLayoutEffect(() => {
    const element = measure.current!;
    const count = () => {
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      if (lineHeight) setLines(Math.max(1, Math.round(element.offsetHeight / lineHeight)));
    };
    count();
    const observer = new ResizeObserver(count);
    observer.observe(element);
    return () => observer.disconnect();
  }, [draft]);
  useEffect(() => onLines(lines), [lines]);

  // 버튼 위까지 감싸는 모양. 크기가 변하는 동안 매번 다시 자른다.
  useEffect(() => {
    const element = shape.current!;
    const draw = () => {
      const host = field.current!;
      const unit = bar.current!.clientWidth / 440;
      const width = host.offsetWidth;
      const extension = element.offsetWidth - width;
      const shaped = unit > 0 && extension > 0.5;
      host.toggleAttribute('data-shaped', shaped);
      if (!shaped) return;
      const path = fieldPath(width / unit, extension / unit, element.offsetHeight / unit, unit);
      element.style.clipPath = `path('${path}')`;
    };
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const scrolls = lines > LINES.max;
  const placeThumb = () => {
    const element = area.current;
    if (!element || !thumb.current) return;
    const room = element.scrollHeight - element.clientHeight;
    const { top, length } = scrollThumb(lines, room > 0 ? element.scrollTop / room : 0);
    thumb.current.style.top = `calc(${top} * var(--u))`;
    thumb.current.style.height = `calc(${length} * var(--u))`;
  };
  useLayoutEffect(placeThumb, [lines, draft]);

  return (
    <div
      ref={bar}
      className="sf-bar"
      data-hidden={hidden || undefined}
      inert={hidden}
      style={{ ...themeVars(theme), '--morph': `${morphMs}ms` } as CSSProperties}
    >
      <form
        className="sf-input"
        data-wide={wide || undefined}
        data-typing={typing || undefined}
        data-extended={lines >= LINES.extendAt || undefined}
        style={
          { '--field-height': fieldHeight(lines), '--shown': Math.min(lines, LINES.max) } as CSSProperties
        }
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <label ref={field} className="sf-field">
          <span ref={shape} className="sf-field-shape" aria-hidden="true" />
          <textarea
            ref={area}
            rows={1}
            value={draft}
            aria-label={placeholder}
            enterKeyHint="send"
            onFocus={() => type(true)}
            onBlur={() => type(false)}
            onChange={(event) => setDraft(event.target.value)}
            onScroll={placeThumb}
            onKeyDown={(event) => {
              // Enter는 보내기, Shift+Enter는 줄바꿈. 한글 조합 중의 Enter는 글자 확정이므로 그대로 둔다.
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
          />
          {/* 끝의 폭 없는 글자는 마지막 빈 줄도 한 줄로 세게 한다. */}
          <span ref={measure} className="sf-measure" aria-hidden="true">
            {`${draft}​`}
          </span>
          {scrolls && <span ref={thumb} className="sf-thumb" aria-hidden="true" />}
          {/* 글자의 대문자 높이를 Figma 좌표에 맞추려고 입력창의 placeholder 대신 쓴다. */}
          {!draft && (
            <span className="sf-placeholder" aria-hidden="true">
              <SwapText text={placeholder} />
            </span>
          )}
        </label>
        <button
          type="button"
          aria-label={ready ? 'Send' : 'Rearrange by voice'}
          data-send={ready || undefined}
          // 보낼 때에는 누르는 순간 입력창이 초점을 잃지 않게 한다. 잃으면 키보드가 내려가며 버튼이 손끝에서 벗어난다.
          onPointerDown={(event) => ready && event.preventDefault()}
          onMouseDown={(event) => ready && event.preventDefault()}
          onClick={ready ? send : onOpenVibe}
        >
          <img src={markIcon} alt="" />
          <SendMark />
        </button>
      </form>
    </div>
  );
}
