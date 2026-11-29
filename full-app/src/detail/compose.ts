// olivia.json의 spotlight에는 modules가 없어, 저장의 종류에서 위젯 구성을 만든다(ARCHITECTURE.md의 청크 규칙).
import data from '../data/olivia.json';
import { checklist, factPages, hasSchedule, isQuoteCard, tilePages } from './genUi';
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
  video: 'video',
  post: 'video', // 게시물은 그림이 큰 카드
  photo: 'image',
  screenshot: 'image',
  product: 'circle',
  ticket: 'image',
};

export const widgetFor = (save: Save): WidgetType => {
  // 문장 카드, 일정이 적힌 표, 체크리스트는 초록 카드(shadowing)가 그 저장의 모습이다.
  if (isQuoteCard(save) || hasSchedule(save) || checklist(save).length) return 'shadowing';
  if (save.kind === 'memo' && save.body.includes('\n')) return 'memo';
  if (save.kind === 'screenshot' && save.quote) return 'article';
  return PRIMARY[save.kind] ?? 'note';
};

// 타일의 순서. 왼쪽 위에는 그림이 큰 카드, 오른쪽 위에는 초록 카드가 오게 한다.
export const ORDER: WidgetType[] = ['video', 'shadowing', 'map', 'circle', 'note', 'article', 'memo', 'image'];

const TILES = 5; // 타일이 이보다 적으면 화면이 비어 보여, 묶음을 펴서 채운다.
// 펴는 순서. 그림이 다른 것, 말이 다른 것부터 편다.
const SPREAD: WidgetType[] = ['video', 'note', 'image', 'shadowing', 'article', 'map'];

const pagesOf = (chunk: Chunk) => chunk.pages ?? tilePages(chunk.type, getSaves(chunk.saveIds));

// 쪽이 둘 이상인 묶음에서 첫 쪽을 떼어 타일 하나로 만든다. 종류를 돌아가며, 타일이 찰 때까지.
function spread(chunks: Chunk[]) {
  const result = [...chunks];
  let turn = 0;
  while (result.length < TILES) {
    const order = SPREAD.map((_, i) => SPREAD[(turn + i) % SPREAD.length]);
    const type = order.find((it) => result.some((chunk) => chunk.type === it && pagesOf(chunk).length > 1));
    if (!type) break;
    turn = SPREAD.indexOf(type) + 1;
    const at = result.findIndex((chunk) => chunk.type === type && pagesOf(chunk).length > 1);
    const chunk = result[at];
    const [first, ...rest] = pagesOf(chunk);
    const part = (id: string, pages: typeof rest): Chunk => ({
      ...chunk,
      id,
      pages,
      saveIds: [...new Set(pages.flatMap((page) => page.saveIds))],
    });
    // 남은 쪽은 원래 id를 지키고, 떼어 낸 타일은 그 앞에 놓는다.
    result.splice(at, 1, part(`${chunk.id}:${result.length}`, [first]), part(chunk.id, rest));
  }
  return result;
}

export function composeChunks(card: Spotlight): Chunk[] {
  const saves = getSaves(card.saveIds);
  // 초록 카드에는 값이 있는 저장이 함께 담긴다. 그 저장은 제 모양의 타일에도 남는다.
  const facts = new Set(factPages(saves).flatMap((page) => page.saveIds));
  // 상품이 하나뿐이면 묶음 대신 글 카드로 둔다.
  const alone = saves.filter((save) => save.kind === 'product').length < 2;
  const typeOf = (save: Save) => (alone && widgetFor(save) === 'circle' ? 'article' : widgetFor(save));
  const chunks = ORDER.flatMap((type): Chunk[] => {
    const members = saves.filter((save) => (type === 'shadowing' ? facts.has(save.id) : typeOf(save) === type));
    if (!members.length) return [];
    const chunk = { id: `${card.id}:${type}`, type, saveIds: members.map((save) => save.id) };
    // 초록 카드의 쪽은 화면의 모든 저장에서 만든 것이라, 타일에 함께 담아 둔다.
    return [type === 'shadowing' ? { ...chunk, pages: factPages(saves) } : chunk];
  });
  return spread(chunks);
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

// 구성 설명의 이름(30:13의 Saved Types)
const KIND_LABELS: Record<string, string> = {
  message: 'Messages',
  video: 'Videos',
  place: 'Places',
  screenshot: 'Screenshots',
  memo: 'Notes',
  photo: 'Photos',
  post: 'Posts',
  link: 'Web Article',
  product: 'Products',
  ticket: 'Tickets',
  todo: 'Checklist',
  voice: 'Voice Memos',
};
const ROWS = 5;

// 묶인 저장을 종류별로 세어 많은 것부터 다섯 줄. 상세로 들어가는 Screenshots는 빠지지 않게 한다.
export function summaryCounts(card: Spotlight) {
  const counts = new Map<string, number>();
  getSaves(card.saveIds).forEach((save) => {
    const label = KIND_LABELS[save.kind];
    if (label) counts.set(label, (counts.get(label) ?? 0) + 1);
  });
  const rows = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  const shown = rows.slice(0, ROWS);
  const shots = rows.find((row) => row.label === 'Screenshots');
  if (shots && !shown.includes(shots)) shown[shown.length - 1] = shots;
  return shown;
}

// 구성 설명 위의 노란 알약: 이 화면의 저장에 적힌 첫 행동
export function firstAction(card: Spotlight) {
  for (const save of getSaves(card.saveIds)) {
    const action = save.actions.find((it) => it.type !== 'source_view');
    if (action) return { label: action.label, saveId: save.id };
  }
  return null;
}
