// 저장에서 값을 읽는 작은 도구들. compose.ts와 genUi.ts가 함께 쓴다.
import data from '../data/olivia.json';
import type { Save } from './types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 저장에 적힌 현지 날짜를 그대로 쓴다(보는 기기의 시간대로 바꾸지 않는다).
export function dateParts(iso: string) {
  const [, year, month, day, time] = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso) ?? [];
  return year ? { year, month: MONTHS[Number(month) - 1], day: Number(day), time } : null;
}

export const placeOf = (save: Save) => data.places.find((place) => place.id === save.targetPlaceIds[0]);

type Entities = Record<string, unknown>;
const text = (save: Save, key: string) => {
  const value = (save.entities as Entities)[key];
  return typeof value === 'string' ? value : undefined;
};
const shortDate = (iso: string) => {
  const date = dateParts(iso);
  return date ? `${date.month} ${date.day}` : '';
};
const sentence = (body: string) => /^.*?[.!?](?=\s|$)/.exec(body)?.[0] ?? body;
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

// 아래의 글은 모두 저장에 적힌 값으로 만든다(피그마 "Data with Widget Modules" 30:13의 모양).

// 노트 카드: 칩, 옮겨 적은 말, 누가 언제
export function noteCopy(save: Save) {
  const chip = save.kind === 'message' ? 'Messages' : save.kind === 'voice' ? 'Voice memo' : 'Your note';
  const said = save.quote ?? (save.body ? capital(save.body.replace(/^Voice memo: /, '')) : '');
  const sender =
    save.kind === 'message'
      ? (data.people.find((person) => person.id === text(save, 'recommendedBy'))?.name ?? /^(\w+):/.exec(save.body)?.[1])
      : /^From (.+?):/.exec(save.body)?.[1]?.replace(/^/, 'from ');
  const date = shortDate(save.savedAt);
  return { chip, quote: said ? `“${said.replace(/\.$/, '')}.”` : '', from: `— ${sender ?? save.sourceApp}, ${date}` };
}

// 지도: "Bondi Beach, pinned for Day 2", 없으면 장소와 거리 이름
export function mapTitle(save: Save) {
  const place = placeOf(save);
  const name = place?.name ?? save.title;
  const pinned = /^Pinned (for [^.]*?)(?: over [^.]*)?\./.exec(save.body)?.[1];
  if (pinned) return `${name}, pinned ${pinned}`;
  const area = place?.area?.split(',')[0];
  return area && area !== name ? `${name}, ${area}` : name;
}

// 영상·게시물·사진 카드의 작은 글
export function mediaNote(save: Save, today: string = data.now.datetime) {
  const date = shortDate(save.savedAt);
  if (save.kind === 'photo') {
    const time = dateParts(save.savedAt)?.time;
    const day = save.savedAt.slice(0, 10) === today.slice(0, 10) ? 'Today' : date;
    return time ? `${day}, ${time}` : day;
  }
  if (save.kind === 'post') {
    const price = text(save, 'price');
    return price ? `${price}, liked ${date}` : `Liked ${date}`;
  }
  if (save.quote) return save.quote;
  // "Reel of waves breaking over the ocean pool at …" → "Waves breaking over the ocean pool"
  const first = sentence(save.body)
    .replace(/^Reel (of )?/, '')
    .replace(/ at .*$/, '')
    .replace(/\.$/, '');
  return capital(first);
}

// 글 카드(기사, 상품 하나, 문장이 있는 스크린샷)
export function articleCopy(save: Save) {
  const chip = save.kind === 'product' ? 'Product' : save.kind === 'screenshot' ? 'Screenshot' : 'Article';
  const price = text(save, 'price');
  const excerpt = save.quote ?? (price ? `${save.body} ${price}.` : save.body);
  return { chip, excerpt };
}

// 점 목록 메모: 본문의 줄
export const memoLines = (save: Save) => save.body.split('\n').filter(Boolean);
