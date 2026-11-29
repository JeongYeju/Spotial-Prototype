// olivia.json의 spotlight에는 modules가 없어, 저장의 종류에서 위젯 구성을 만든다(ARCHITECTURE.md의 청크 규칙).
import data from '../data/olivia.json';
import { checklist, factPages, hasSchedule, isQuoteCard } from './genUi';
import type { Chunk, GalleryKind, Save, Spotlight, WidgetType } from './types';

export { dateParts, placeOf } from './saves';

const saveById = new Map<string, Save>(data.saves.map((save) => [save.id, save]));

export const getSaves = (ids: string[]) => ids.flatMap((id) => saveById.get(id) ?? []);

const PRIMARY: Record<string, WidgetType> = {
  message: 'note',
  memo: 'note',
  voice: 'note',
  place: 'map',
  link: 'article',
  post: 'article',
  video: 'video',
  photo: 'image',
  product: 'image',
  ticket: 'image',
};

export const widgetFor = (save: Save): WidgetType => {
  // 문장 카드, 일정이 적힌 표, 체크리스트는 숫자·목록 타일(shadowing)이 그 저장의 모습이다.
  if (isQuoteCard(save) || hasSchedule(save) || checklist(save).length) return 'shadowing';
  return save.kind === 'screenshot' ? (save.quote ? 'note' : 'image') : (PRIMARY[save.kind] ?? 'note');
};

// 화면에 놓는 순서(두 열에 위에서부터 채운다).
const ORDER: WidgetType[] = ['note', 'shadowing', 'map', 'video', 'article', 'image'];

export function composeChunks(card: Spotlight): Chunk[] {
  const saves = getSaves(card.saveIds);
  // 숫자·목록 타일에는 값이 있는 저장이 함께 담긴다. 그 저장은 제 모양의 타일에도 남는다.
  const facts = new Set(factPages(saves).flatMap((page) => page.saveIds));
  return ORDER.flatMap((type) => {
    const members = saves.filter((save) => (type === 'shadowing' ? facts.has(save.id) : widgetFor(save) === type));
    return members.length ? [{ id: `${card.id}:${type}`, type, saveIds: members.map((save) => save.id) }] : [];
  });
}

// 상단 이미지 상세: 이미지가 있는 저장 전부, 대표 이미지부터. Screenshots 상세: 스크린샷 저장.
export function galleryChunk(card: Spotlight, kind: GalleryKind): Chunk {
  const saves = getSaves(card.saveIds);
  const members =
    kind === 'hero'
      ? saves.filter((save) => save.image).sort((a, b) => Number(b.id === card.heroSaveId) - Number(a.id === card.heroSaveId))
      : saves.filter((save) => save.kind === 'screenshot');
  return { id: `${card.id}:${kind}`, type: 'image', saveIds: members.map((save) => save.id) };
}

export type Arrangement = {
  lead?: WidgetType[]; // 맨 위로 올릴 위젯 종류
  focus?: string[]; // 또렷하게 둘 저장
};

// 화면 대화에 따라 타일의 자리와 모습을 정한다(ask.ts). 또렷한 타일은 그 저장을 보이고 나머지는 물러난다.
export function arrangeChunks(chunks: Chunk[], { lead = [], focus = [] }: Arrangement): Chunk[] {
  return chunks.map((chunk) => {
    const face = focus.find((id) => chunk.saveIds.includes(id));
    return { ...chunk, lead: lead.includes(chunk.type), faceId: face, dim: focus.length > 0 && !face };
  });
}

export const galleryKind = (chunk: Chunk): GalleryKind | null =>
  chunk.id.endsWith(':hero') ? 'hero' : chunk.id.endsWith(':screenshots') ? 'screenshots' : null;

// 타일에 보일 저장. 대표 이미지는 위에 이미 있으므로, 같은 묶음에 다른 것이 있으면 그것을 보인다.
export function faceOf(saves: Save[], heroSaveId: string) {
  return saves.find((save) => save.id !== heroSaveId && save.image) ?? saves[0];
}

// 구성 설명: 묶인 저장을 유형별로 센다. 0개인 줄은 그리지 않는다.
export function summaryCounts(card: Spotlight) {
  const saves = getSaves(card.saveIds);
  const count = (test: (save: Save) => boolean) => saves.filter(test).length;
  return [
    { label: 'Quick Notes', count: count((s) => ['memo', 'message', 'voice', 'todo'].includes(s.kind)) },
    { label: 'Action', count: count((s) => s.actions.some((action) => action.type !== 'source_view')) },
    { label: 'Screenshots', count: count((s) => s.kind === 'screenshot') },
    { label: 'Web Article', count: count((s) => s.kind === 'link' || s.kind === 'post') },
    { label: 'Spotial Saved', count: count((s) => s.saveMethod === 'spot') },
  ].filter((row) => row.count > 0);
}
