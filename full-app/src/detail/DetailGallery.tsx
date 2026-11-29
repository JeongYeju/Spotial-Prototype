import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import linkIcon from './assets/link.svg';
import openIcon from './assets/open.svg';
import { BottomBlur } from './BottomBlur';
import { dateParts, getSaves } from './compose';
import { playHeroTransition } from './heroTransition';
import { Photo } from './Photo';
import { themeVars } from './theme';
import type { Chunk, GalleryKind, Spotlight } from './types';
import './SpotlightFull.css';

type Props = {
  kind: GalleryKind;
  card: Spotlight;
  chunk: Chunk; // 보여 줄 저장들
  initialIndex?: number;
  closing?: boolean;
  onShow?: (saveId: string) => void; // 보고 있는 이미지가 바뀔 때
  onBack: () => void;
};

const TITLES: Record<GalleryKind, string> = { hero: 'Images', screenshots: 'Screenshots' };
const EDGE = 28; // 왼쪽 가장자리에서 시작한 밀기(px)
const SWIPE = 70;
const PULL = 50; // 아래 손잡이를 위로 끌거나, 화면을 아래로 쓸어 닫는 거리
const FLICK = 40; // 마우스로 끌어 다음 장으로 넘기는 거리
const SNAP_MS = 280;
const IDLE_MS = 160; // 스크롤이 멈춘 뒤 이만큼 지나도 중간이면 가까운 장으로 붙인다

// 상단 이미지 상세(103:192)와 Screenshots 상세(103:224). 이미지를 좌우로 넘긴다.
export function DetailGallery({ kind, card, chunk, initialIndex = 0, closing = false, onShow, onBack }: Props) {
  const saves = getSaves(chunk.saveIds);
  const [index, setIndex] = useState(initialIndex);
  const start = useRef<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; last: number; left: number; page: number } | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const touching = useRef(false);
  const idle = useRef(0);
  const frame = useRef(0);
  const shownIndex = useRef(0);
  shownIndex.current = index;

  // 마지막으로 본 이미지부터 연다.
  useLayoutEffect(() => {
    const track = root.current?.querySelector('.sf-gallery-track');
    if (track) track.scrollLeft = initialIndex * track.clientWidth;
  }, []);

  // 상단 이미지 상세는 Full이 아래로 미끄러지며 열리고 닫힌다.
  useLayoutEffect(() => {
    if (kind !== 'hero') return;
    return playHeroTransition(root.current!, shownIndex.current, closing);
  }, [kind, closing]);

  // 닫으면 지금 보는 이미지가 Full의 상단 이미지가 된다.
  const shownId = saves[Math.min(index, saves.length - 1)]?.id;
  useEffect(() => {
    if (!closing) onShow?.(shownId);
  }, [shownId]);

  // 손가락은 브라우저의 가로 스크롤이 처리한다. 마우스는 직접 끌어 넘긴다.
  const slideTo = (page: number) => {
    const track = trackRef.current;
    if (!track) return;
    cancelAnimationFrame(frame.current);
    const to = Math.min(saves.length - 1, Math.max(0, page)) * track.clientWidth;
    const begin = track.scrollLeft;
    const startedAt = performance.now();
    track.style.scrollSnapType = 'none';
    const slide = (now: number) => {
      const t = Math.min(1, (now - startedAt) / SNAP_MS);
      track.scrollLeft = begin + (to - begin) * (1 - (1 - t) ** 3);
      if (t < 1) frame.current = requestAnimationFrame(slide);
      else {
        frame.current = 0;
        track.style.scrollSnapType = '';
      }
    };
    frame.current = requestAnimationFrame(slide);
  };

  const dragStart = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button > 0) return;
    const track = event.currentTarget;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    const { clientX } = event;
    drag.current = { x: clientX, last: clientX, left: track.scrollLeft, page: Math.round(track.scrollLeft / track.clientWidth) };
    track.setPointerCapture(event.pointerId);
    track.style.scrollSnapType = 'none';
  };

  const dragEnd = () => {
    const from = drag.current;
    if (!from) return;
    drag.current = null;
    const moved = from.last - from.x;
    slideTo(from.page + (moved < -FLICK ? 1 : moved > FLICK ? -1 : 0));
  };

  const dragMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    // 창 밖에서 단추를 놓으면 놓았다는 신호가 오지 않는다.
    if (!(event.buttons & 1)) return dragEnd();
    drag.current.last = event.clientX;
    event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x);
  };

  // 어떤 이유로든 두 장 사이에 멈춰 있으면 가까운 장으로 붙인다.
  const settleLater = () => {
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(() => {
      const track = trackRef.current;
      if (!track || drag.current || touching.current || frame.current) return;
      const page = track.scrollLeft / track.clientWidth;
      if (Math.abs(page - Math.round(page)) * track.clientWidth > 1) slideTo(Math.round(page));
    }, IDLE_MS);
  };

  useEffect(() => {
    // 화면 갈무리 도구 등이 마우스를 가져가면 끌기를 끝낸다.
    window.addEventListener('blur', dragEnd);
    return () => {
      window.removeEventListener('blur', dragEnd);
      window.clearTimeout(idle.current);
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, []);
  const save = saves[Math.min(index, saves.length - 1)];
  const date = dateParts(save.savedAt);
  const link = (save.actions.find((action) => action.type === 'open_source') as { url?: string } | undefined)?.url;

  return (
    <div
      ref={root}
      className={`sf sf-source sf-gallery sf-gallery-${kind}${closing ? ' sf-source-closing' : ''}`}
      style={themeVars(card.theme)}
      role="dialog"
      aria-label={TITLES[kind]}
      onPointerDown={(event) => {
        // 둘째 손가락이 닿으면 핀치다. 당겨서 닫기로 보지 않는다.
        start.current = event.isPrimary ? { x: event.clientX, y: event.clientY } : null;
      }}
      onPointerUp={(event) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        const fromEdge = from.x - event.currentTarget.getBoundingClientRect().left < EDGE;
        const dx = event.clientX - from.x;
        const dy = event.clientY - from.y;
        if (Math.abs(dy) > Math.abs(dx)) {
          if (dy > PULL || (kind === 'hero' && dy < -PULL)) onBack();
          // 앞 장이 있으면 가장자리에서 밀어도 이전 이미지로 넘긴다.
        } else if (fromEdge && dx > SWIPE && index === 0) onBack();
      }}
    >
      <div
        ref={trackRef}
        className="sf-gallery-track"
        onPointerDown={dragStart}
        onPointerMove={dragMove}
        onPointerUp={dragEnd}
        onPointerCancel={dragEnd}
        onLostPointerCapture={dragEnd}
        onTouchStart={() => {
          touching.current = true;
        }}
        onTouchEnd={() => {
          touching.current = false;
          settleLater();
        }}
        onTouchCancel={() => {
          touching.current = false;
          settleLater();
        }}
        onScroll={(event) => {
          const track = event.currentTarget;
          setIndex(Math.round(track.scrollLeft / track.clientWidth));
          settleLater();
        }}
      >
        {saves.map((item) => (
          <figure key={item.id} aria-label={item.title}>
            <Photo path={item.image} />
          </figure>
        ))}
      </div>

      {/* 상단 이미지 상세의 아래쪽은 실제 Full의 위젯이 내려와 보인다(heroTransition.ts). */}
      {kind === 'screenshots' && <BottomBlur />}

      {/* 데이터에 뒤로 가기 버튼이 없어, 유형 칩을 눌러도 돌아간다. */}
      <button data-chrome type="button" className="sf-chip sf-gallery-type" onClick={onBack} aria-label={`${TITLES[kind]}, back`}>
        <span className="sf-cap">{TITLES[kind]}</span>
      </button>
      {/* 저장에 원본 주소가 있을 때만 그린다. */}
      {link && (
        <div data-chrome className="sf-source-actions sf-gallery-actions">
          <button type="button" aria-label="Copy link" onClick={() => navigator.clipboard?.writeText(link)}>
            <img src={linkIcon} alt="" />
          </button>
          <a href={link} target="_blank" rel="noreferrer" aria-label="Open source">
            <img src={openIcon} alt="" />
          </a>
        </div>
      )}

      {saves.length > 1 && (
        <span data-chrome data-late className="sf-dots sf-gallery-dots" aria-label={`${index + 1} of ${saves.length}`}>
          {/* 이미지 한 장에 점 하나. 보고 있는 장이 진하다. */}
          {saves.map((item, i) => (
            <i key={item.id} data-on={i === index || undefined} />
          ))}
        </span>
      )}

      <p data-chrome data-late data-dim className="sf-gallery-app">{save.sourceApp}</p>
      {date && (
        <p data-chrome data-late data-dim className="sf-gallery-saved">
          Saved
          <br />
          {date.day} {date.month.toUpperCase()} {date.year}
        </p>
      )}

      {kind === 'hero' && <button data-chrome type="button" className="sf-grabber" aria-label="Back to Spotlight" onClick={onBack} />}

    </div>
  );
}
