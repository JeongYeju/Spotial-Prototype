import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import '@fontsource/syncopate/400.css';
import '@fontsource/syncopate/700.css';
import { RiseText } from '../vibe/Rise';
import '../vibe/VibeTalk.css'; // 타이포 모션(.vt-rise)
import { BottomBlur } from './BottomBlur';
import { BottomGlow } from './BottomGlow';
import { galleryChunk, getSaves } from './compose';
import { themeField } from './field';
import { followKeyboard } from './keyboardScroll';
import { Photo } from './Photo';
import { topFade } from './scrollFade';
import { themeVars } from './theme';
import type { SpotlightFullProps } from './types';
import { gridItems, unit, WidgetGrid } from './WidgetGrid';
import './SpotlightFull.css';

const SCROLL_END = 138; // 마지막 위젯 아래의 여백(440폭 단위). 바닥 흐림(130)보다 크게

// 하단 입력 행은 화면들이 함께 쓰므로 바깥(DetailRoute)에서 그린다.
export function SpotlightFull({ card, chunks, onSelectChunk }: SpotlightFullProps) {
  const field = useMemo(() => themeField(card.theme), [card.theme]);
  const { bottom } = gridItems(card, chunks);
  const hero = getSaves([card.coverSaveId ?? card.heroSaveId])[0];
  const screenshots = galleryChunk(card, 'screenshots');
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => followKeyboard(scroll.current!), []);

  return (
    // onTouchStart: iOS Safari에서 :active(누름 반응)가 켜지게 한다.
    <div
      className="sf"
      style={{ ...themeVars(card.theme), '--sf-field-image': `url(${field})` } as CSSProperties}
      onTouchStart={() => {}}
    >
      <BottomGlow />

      <div
        ref={scroll}
        className="sf-scroll"
        // 스크롤마다 다시 그리지 않도록 CSS 변수만 바꾼다.
        onScroll={(event) => {
          const element = event.currentTarget;
          const fade = topFade(element.scrollTop / (element.clientWidth / 440));
          element.parentElement?.style.setProperty('--fade', fade.toFixed(3));
        }}
      >
        {/* 끝까지 올리면 마지막 위젯이 아래 흐림 위로 나온다. */}
        <div className="sf-content" style={{ height: unit(bottom + SCROLL_END) }}>
          <header className="sf-hero">
            <Photo key={hero?.image} path={hero?.image} />
            <span className="sf-hero-shade" />
          </header>
          <h1 className="sf-heading" key={card.id}>
            <RiseText text={card.title} />
          </h1>

          {/* 상단 이미지를 누르면 이미지 상세 */}
          <button
            type="button"
            className="sf-hero-hit"
            aria-label="Open images"
            onClick={() => onSelectChunk(galleryChunk(card, 'hero'))}
          />

          <WidgetGrid
            card={card}
            chunks={chunks}
            onSelect={onSelectChunk}
            onScreenshots={screenshots.saveIds.length ? () => onSelectChunk(screenshots) : undefined}
          />
        </div>
      </div>

      <div className="sf-top-fade" aria-hidden="true" />
      <BottomBlur />
    </div>
  );
}
