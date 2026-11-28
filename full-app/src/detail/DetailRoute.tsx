import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import data from '../data/olivia.json';
import { VibeTalk } from '../vibe/VibeTalk';
import { composeChunks, faceOf, galleryChunk, galleryKind, getSaves } from './compose';
import { DetailGallery } from './DetailGallery';
import { Handles } from './SharedHandles';
import { HERO_CLOSE_MS, HERO_OPEN_MS } from './heroTransition';
import { InputRow } from './InputRow';
import { rearrange } from './rearrange';
import { SourceView } from './SourceView';
import { SpotlightFull } from './SpotlightFull';
import type { GalleryKind } from './types';
import { emerge, recede, VIBE_EXIT_MS, VIBE_GLOW_MS } from './vibeTransition';

const CLOSE_MS = 280; // 위에 열린 화면이 흐려지며 닫히는 시간(CSS의 sf-close)
const MORPH_MS = 600; // 그 밖의 화면에서 입력창 폭이 바뀌는 시간

// Full 위에 열린 것. 방문 기록에 올려, Safari의 뒤로 가기 제스처로도 하나씩 닫히게 한다.
type View = { source?: string; gallery?: GalleryKind; vibe?: boolean };
type Layer = { source: string; gallery?: undefined } | { gallery: GalleryKind; source?: undefined };

// 새로고침 전에 남은 방문 기록은 지금 화면과 맞지 않으므로, 이번에 연 기록만 따른다.
const SESSION = Math.random().toString(36).slice(2);
const entry = (view: View) => ({ sf: view, session: SESSION });

// /full 확인용 화면. ?id=sp_bondi 또는 #/full?id=sp_bondi 로 다른 Spotlight를 볼 수 있다.
export function DetailRoute() {
  const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
  const id = new URLSearchParams(hashQuery || window.location.search).get('id');
  const first = data.spotlights.find((item) => item.id === id) ?? data.spotlights.find((item) => item.id === 'sp_harbour')!;
  const [asked, setAsked] = useState<{ cardId: string; run: number } | null>(null);
  const [view, setView] = useState<View>({});
  const [exitingToSummary, setExitingToSummary] = useState(false);
  const base = (asked && rearrange(asked.cardId)) || first;
  // Spotlight마다 마지막으로 본 이미지. 돌아오면 그 이미지가 상단에 남는다.
  const [covers, setCovers] = useState<Record<string, string>>({});
  const card = { ...base, coverSaveId: covers[base.id] };
  const cover = card.coverSaveId ?? card.heroSaveId;
  const chunks = composeChunks(card);
  const openKey = view.source ?? view.gallery;
  // 닫히는 모션 동안에는 직전의 화면을 남겨 둔다.
  const [shown, setShown] = useState<Layer>();
  if (openKey && (shown?.source ?? shown?.gallery) !== openKey) {
    setShown(view.source ? { source: view.source } : { gallery: view.gallery! });
  }

  useEffect(() => {
    if (openKey || !shown) return;
    // 움직임이 끝난 직후에 치운다.
    const closeMs = shown.gallery === 'hero' ? HERO_CLOSE_MS + 40 : CLOSE_MS;
    const timer = window.setTimeout(() => setShown(undefined), closeMs);
    return () => window.clearTimeout(timer);
  }, [openKey, shown]);

  // 바이브토크. 닫은 뒤에도 걷히는 동안은 남겨 두고, 열 때마다 새로 시작한다.
  const vibeOpen = Boolean(view.vibe);
  const [vibe, setVibe] = useState({ open: false, mounted: false, run: 0 });
  if (vibeOpen !== vibe.open) {
    setVibe({ open: vibeOpen, mounted: true, run: vibe.run + Number(vibeOpen) });
  }
  const vibeLeaving = vibe.mounted && !vibeOpen;

  useEffect(() => {
    if (!vibeLeaving) return;
    const timer = window.setTimeout(() => setVibe((it) => ({ ...it, mounted: false })), VIBE_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [vibeLeaving]);

  // 열리면 화면의 모듈들이 뒤로 물러나고, 닫히면 돌아온다.
  const stage = useRef<HTMLElement>(null);
  const receded = useRef<Animation[]>([]);
  useLayoutEffect(() => {
    if (vibeOpen) {
      receded.current = recede(stage.current!);
    } else if (receded.current.length) {
      emerge(stage.current!, receded.current);
      receded.current = [];
    }
  }, [vibeOpen]);

  const leaving = useRef(false); // 뒤로 가는 중

  useEffect(() => {
    // 지금 자리는 아무것도 열지 않은 Full이다.
    window.history.replaceState(entry({}), '');
    const back = (event: PopStateEvent) => {
      leaving.current = false;
      setView(event.state?.session === SESSION ? event.state.sf : {});
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  const open = (next: View) => {
    window.history.pushState(entry(next), '');
    setView(next);
  };

  // 손잡이를 끌면 밀기와 누르기가 함께 들어올 수 있어, 한 번만 뒤로 간다.
  const goBack = () => {
    if (leaving.current) return;
    leaving.current = true;
    window.history.back();
  };
  const openVibe = () => open({ ...view, vibe: true });

  const closeVibe = () => {
    if (!vibeOpen) return; // 걷히는 중
    setView({ ...view, vibe: false });
    window.history.back();
  };

  // 열린 것을 모두 닫고, 고른 질문의 Spotlight로 Full을 바꾼다.
  const applyMatch = (cardId: string) => {
    if (!vibeOpen) return;
    const depth = Number(Boolean(openKey)) + Number(Boolean(view.vibe));
    setAsked((previous) => ({ cardId, run: (previous?.run ?? 0) + 1 }));
    setView({});
    if (depth) window.history.go(-depth);
  };

  const exitToSummary = () => {
    if (exitingToSummary || openKey || view.vibe) return;
    setExitingToSummary(true);
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'spotial-exit-full' }, '*');
    }
  };

  useEffect(() => {
    const pointers = new Map<number, { x: number; y: number }>();
    let startDist = 0;
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        startDist = Math.hypot(b.x - a.x, b.y - a.y);
      }
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && startDist > 20) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        if (startDist - dist > 42) {
          startDist = 0;
          exitToSummary();
        }
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) startDist = 0;
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.deltaY > 18) {
        e.preventDefault();
        exitToSummary();
      }
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('wheel', onWheel);
    };
  }, [exitingToSummary, openKey, view.vibe]);

  return (
    <main ref={stage}>
      {/* Full은 아래에 그대로 두어 읽던 위치가 남는다. 재구성하면 key가 바뀌어 처음부터 다시 나타난다. */}
      <SpotlightFull
        key={`${card.id}:${asked?.run ?? 0}`}
        card={card}
        chunks={chunks}
        onSelectChunk={(chunk) => {
          const gallery = galleryKind(chunk);
          open(gallery ? { gallery } : { source: faceOf(getSaves(chunk.saveIds), card.heroSaveId).id });
        }}
        onOpenVibe={openVibe}
      />
      {shown?.source && (
        <SourceView
          key={shown.source}
          save={getSaves([shown.source])[0]}
          theme={card.theme}
          closing={!openKey}
          onBack={goBack}
        />
      )}
      {shown?.gallery && (
        <DetailGallery
          key={shown.gallery}
          kind={shown.gallery}
          card={card}
          chunk={galleryChunk(card, shown.gallery)}
          initialIndex={
            shown.gallery === 'hero' ? Math.max(0, galleryChunk(card, 'hero').saveIds.indexOf(cover)) : 0
          }
          closing={!openKey}
          onShow={
            shown.gallery === 'hero' ? (saveId) => setCovers((all) => ({ ...all, [card.id]: saveId })) : undefined
          }
          onBack={goBack}
        />
      )}
      <InputRow
        placeholder={openKey ? 'Ask about this source' : 'Ask or rearrange this grid'}
        wide={Boolean(openKey)}
        morphMs={view.gallery === 'hero' ? HERO_OPEN_MS : shown?.gallery === 'hero' ? HERO_CLOSE_MS : MORPH_MS}
        theme={card.theme}
        // 1차는 기록만 한다. 재구성은 매칭 연결 뒤에.
        onSubmit={(text) =>
          openKey
            ? console.info('[full] source_question', { saveId: view.source ?? cover, text })
            : console.info('[full] rearrange_request', { spotlightId: card.id, text })
        }
        onOpenVibe={openVibe}
      />
      {/* 상단 이미지 상세에서는 위 핸들이 손잡이가 된다. Summary 복귀 시 좌하단 핸들이 Source View와 동일한 Smart Animate로 모핑한다. */}
      <Handles
        mode={exitingToSummary || view.source ? 'source' : view.gallery === 'hero' ? 'images' : view.gallery ? 'hidden' : 'full'}
        theme={card.theme}
        onBack={goBack}
        onExitFull={exitToSummary}
      />
      {/* /vibe와 같은 바이브토크를 Full과 Source View 위에 놓는다. */}
      {vibe.mounted && (
        <div
          key={vibe.run}
          className="sf-vibe"
          data-leaving={vibeLeaving || undefined}
          style={{ '--vibe-enter': `${VIBE_GLOW_MS}ms`, '--vibe-exit': `${VIBE_EXIT_MS}ms` } as CSSProperties}
          // 닫기를 누르면 바이브토크가 처음 화면으로 되돌아가기 전에, 보이는 모습 그대로 걷어 낸다.
          onClickCapture={(event) => {
            if (!(event.target as Element).closest('.vt-close')) return;
            event.stopPropagation();
            closeVibe();
          }}
        >
          <VibeTalk
            context={{ ...data.entryContexts.maps.context, for: card.intents }}
            candidates={data.guideQueries}
            onMatch={(result) => applyMatch(result.cardId)}
            onCancel={closeVibe}
          />
        </div>
      )}
    </main>
  );
}
