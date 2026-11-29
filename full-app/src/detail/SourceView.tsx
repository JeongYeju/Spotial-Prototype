import { useRef } from 'react';
import linkIcon from './assets/link.svg';
import openIcon from './assets/open.svg';
import { dateParts } from './compose';
import { Photo } from './Photo';
import { Squircle } from './SmoothBox';
import { themeVars } from './theme';
import type { Save } from './types';
import './SpotlightFull.css';

const TYPE_LABELS: Record<string, string> = {
  video: 'Videos',
  link: 'Articles',
  post: 'Posts',
  photo: 'Photos',
  screenshot: 'Screenshots',
  place: 'Places',
  message: 'Messages',
  memo: 'Notes',
  voice: 'Voice memos',
  product: 'Products',
  ticket: 'Tickets',
  todo: 'Checklists',
};

type Props = {
  save: Save;
  theme: string;
  closing?: boolean; // 닫히는 동안(핸들이 돌아가는 사이에 흐려진다)
  morphing?: boolean; // 가운데 카드가 타일로 모핑하며 닫힌다(sourceMorph.ts).
  onBack: () => void;
};

const EDGE = 28; // 왼쪽 가장자리에서 시작한 밀기만 뒤로 가기로 본다(px).
const SWIPE = 70;

// 저장했던 원래 앱 화면을 보여 준다(콘텐츠 이미지를 크게 보는 화면이 아니다).
export function SourceView({ save, theme, closing = false, morphing = false, onBack }: Props) {
  const start = useRef<number | null>(null);
  const date = dateParts(save.savedAt);
  // 앱 화면 캡처는 아직 데이터에 없다. 없으면 회색 자리표시이며, 콘텐츠 이미지로 채우지 않는다.
  const captures = save as Save & { appScreenAssetId?: string; savedScreenAssetId?: string };
  const capture = captures.appScreenAssetId ?? captures.savedScreenAssetId;
  const source = save.actions.find((action) => action.type === 'open_source') as { url?: string } | undefined;

  return (
    <div
      className={`sf sf-source${closing ? ' sf-source-closing' : ''}${morphing ? ' sf-source-morphing' : ''}`}
      style={themeVars(theme)}
      role="dialog"
      aria-label={save.title}
      onPointerDown={(event) => {
        // 둘째 손가락이 닿으면 핀치다. 밀어서 뒤로 가기로 보지 않는다.
        if (!event.isPrimary) {
          start.current = null;
          return;
        }
        const left = event.currentTarget.getBoundingClientRect().left;
        start.current = event.clientX - left < EDGE ? event.clientX : null;
      }}
      onPointerUp={(event) => {
        if (start.current !== null && event.clientX - start.current > SWIPE) onBack();
        start.current = null;
      }}
    >
      <header className="sf-hero">
        <Photo path={save.image} />
        {/* 사진 아래가 바탕색으로 녹는다(11:1424). */}
        <span className="sf-hero-shade" />
      </header>
      <span className="sf-chip sf-chip-glass sf-source-type">
        <span className="sf-cap">{TYPE_LABELS[save.kind] ?? 'Saves'}</span>
      </span>

      {source?.url && (
        <div className="sf-source-actions">
          <button type="button" aria-label="Copy link" onClick={() => navigator.clipboard?.writeText(source.url!)}>
            <img src={linkIcon} alt="" />
          </button>
          <a href={source.url} target="_blank" rel="noreferrer" aria-label="Open source">
            <img src={openIcon} alt="" />
          </a>
        </div>
      )}

      {date && (
        <p className="sf-source-saved">
          Saved
          <br />
          {date.day} {date.month.toUpperCase()} {date.year}
        </p>
      )}
      <p className="sf-source-app">{save.sourceApp}</p>
      <h1 className="sf-source-title">
        <span>{save.title}</span>
      </h1>

      <Squircle size={{ w: 384, h: 610 }} radii={[54, 54, 54, 54]} smoothing={0.7} className="sf-capture">
        <div role="img" aria-label={capture ? 'Saved app screen' : 'App screen not available'}>
          <Photo path={capture} className="sf-capture-shot" />
          {capture && <Photo path={capture} className="sf-capture-shot sf-capture-soft" />}
        </div>
      </Squircle>

    </div>
  );
}
