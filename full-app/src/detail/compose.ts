// olivia.json의 spotlight에는 modules가 없어, 저장의 종류에서 위젯 구성을 만든다(ARCHITECTURE.md의 청크 규칙).
import data from '../data/olivia.json';
import type { Chunk, GalleryKind, Save, Spotlight, WidgetType } from './types';

const saveById = new Map<string, Save>(data.saves.map((save) => [save.id, save]));

export const getSaves = (ids: string[]) => ids.flatMap((id) => saveById.get(id) ?? []);

const PRIMARY: Record<string, WidgetType> = {
  message: 'note',
  memo: 'note',
  voice: 'note',
  todo: 'note',
  place: 'map',
  link: 'article',
  post: 'article',
  video: 'video',
  photo: 'image',
  product: 'image',
  ticket: 'image',
};

const widgetFor = (save: Save): WidgetType =>
  save.kind === 'screenshot' ? (save.quote ? 'note' : 'image') : (PRIMARY[save.kind] ?? 'note');

export type TimeRow = { label: string; value: string; stacked: boolean };

const TIME_LABELS: Record<string, string> = {
  distance: 'Distance',
  depart: 'Depart',
  arrive: 'Arrive',
  return: 'Return',
  checkIn: 'Check-in',
  checkOut: 'Check-out',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 저장에 적힌 현지 날짜를 그대로 쓴다(보는 기기의 시간대로 바꾸지 않는다).
export function dateParts(iso: string) {
  const [, year, month, day, time] = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso) ?? [];
  return year ? { year, month: MONTHS[Number(month) - 1], day: Number(day), time } : null;
}

export const placeOf = (save: Save) => data.places.find((place) => place.id === save.targetPlaceIds[0]);

// 쉐도잉 청크의 줄. 저장에 적힌 사실만 쓴다.
export function timeRows(saves: Save[]): TimeRow[] {
  return saves.flatMap((save) => {
    const entities = save.entities as Record<string, unknown>;
    const rows: TimeRow[] = [];
    if (typeof entities.bestTime === 'string') {
      rows.push({ label: entities.bestTime, value: placeOf(save)?.name ?? save.title, stacked: true });
    }
    for (const [key, label] of Object.entries(TIME_LABELS)) {
      const value = entities[key];
      if (typeof value !== 'string') continue;
      const date = dateParts(value);
      const text = date ? [`${date.day} ${date.month}`, date.time].filter(Boolean).join(' ') : value;
      rows.push({ label, value: text, stacked: false });
    }
    return rows;
  });
}

// 화면에 놓는 순서(두 열에 위에서부터 채운다).
const ORDER: WidgetType[] = ['note', 'shadowing', 'map', 'video', 'article', 'image'];

export function composeChunks(card: Spotlight): Chunk[] {
  const saves = getSaves(card.saveIds);
  return ORDER.flatMap((type) => {
    const members = saves.filter((save) =>
      type === 'shadowing' ? timeRows([save]).length > 0 : widgetFor(save) === type,
    );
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
