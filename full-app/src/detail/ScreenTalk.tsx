import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { RiseWords } from '../vibe/Rise';
import spotIcon from '../vibe/assets/spot-label.svg';
import { riseSentence, swapOutMs, swapSentence } from '../vibe/typeMotion';
import '../vibe/VibeTalk.css'; // 타이포 모션(.vt-rise, .vt-lift)
import { REPLY_AT_MS, replyStep } from './talkTiming';
import './SpotlightFull.css';

export type Exchange = { key: number; query: string; reply: string };

// 그늘이 그대로 덮을 수 있는 두 줄의 높이(440폭 단위). 이보다 높아진 만큼 그늘도 올라간다.
const COVERED = 87;

type Props = {
  exchange?: Exchange; // 없으면 걷힌다.
  lines: number; // 입력창의 줄 수. 입력창이 자라면 대화가 위로 비킨다.
  source?: boolean; // Source View. 아래 핸들 위로 비킨다.
};

// 화면을 보며 나누는 대화(피그마 134:812). 타일은 아래부터 그늘과 흐림 뒤로 물러나고,
// 내 말은 오른쪽에 작고 옅게, Spot의 말은 로고와 함께 왼쪽에 놓인다. 마지막 한 번의 주고받음만 보인다.
export function ScreenTalk({ exchange, lines, source = false }: Props) {
  // 걷히는 동안과 새 말로 바뀌는 동안에는 직전의 글을 남겨 둔다.
  const open = Boolean(exchange);
  const [shown, setShown] = useState<{ now?: Exchange; before?: Exchange; open?: boolean }>({});
  if (exchange && exchange.key !== shown.now?.key) {
    // 이미 걷힌 말은 다시 보이지 않는다.
    setShown({ now: exchange, before: shown.open ? shown.now : undefined, open });
  } else if (shown.now && Boolean(shown.open) !== open) {
    setShown({ ...shown, open });
  }

  useEffect(() => {
    if (!shown.before) return;
    const timer = window.setTimeout(
      () => setShown((it) => ({ ...it, before: undefined })),
      swapOutMs(shown.before.reply),
    );
    return () => window.clearTimeout(timer);
  }, [shown.before]);

  const { now, before } = shown;

  const root = useRef<HTMLDivElement>(null);
  const said = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = said.current;
    if (!element) return;
    const measure = () => {
      const unit = element.clientWidth / 440;
      root.current?.style.setProperty('--extra', `${Math.max(0, element.offsetHeight - COVERED * unit)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [now?.key]);

  if (!now) return null;

  return (
    <div
      ref={root}
      className="sf-talk"
      data-open={open || undefined}
      data-source={source || undefined}
      style={{ '--field': lines > 1 ? 105 : 46 } as CSSProperties}
    >
      {/* 그늘과 흐림. 손길은 통과시켜 아래를 스크롤할 수 있다. 누르면 걷힌다(DetailRoute). */}
      <div className="sf-talk-shade" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      {before && (
        <div key={`out-${before.key}`} className="sf-talk-lines" aria-hidden="true">
          <p className="sf-talk-mine">
            <span>
              <RiseWords words={swapSentence(before.query)} motion="vt-lift" />
            </span>
          </p>
          <p className="sf-talk-spot">
            <RiseWords words={swapSentence(before.reply)} motion="vt-lift" />
          </p>
        </div>
      )}
      <div ref={said} key={now.key} className="sf-talk-lines" role="status">
        <p className="sf-talk-mine">
          <span>
            <RiseWords words={swapSentence(now.query)} />
          </span>
        </p>
        <p className="sf-talk-spot">
          <img src={spotIcon} alt="" style={{ animationDelay: `${REPLY_AT_MS}ms` }} />
          <span aria-hidden="true">
            <RiseWords words={riseSentence(now.reply, REPLY_AT_MS, replyStep(now.reply))} />
          </span>
          <span className="vt-sr-only">{now.reply}</span>
        </p>
      </div>
    </div>
  );
}
