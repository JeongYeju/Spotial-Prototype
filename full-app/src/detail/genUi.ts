// 타일에 담을 내용(페이지)을 저장의 내용에서 만든다(피그마 "Data with Widget Modules" 30:13).
// 지금은 규칙이고, 나중에는 LLM이 같은 모양(Page)을 내면 된다. 저장에 적힌 값만 쓴다.
import type { Save, WidgetType } from './types';
import { dateParts, placeOf } from './saves';

// done이 있는 줄은 체크리스트다. 긴 항목이 보이도록 값 대신 표시를 그린다(value는 읽어 주는 말).
export type Row = { label: string; value: string; stacked?: boolean; done?: boolean };

export type Page = { saveIds: string[] } & (
  | { kind: 'save' } // 저장 하나를 그 타일의 위젯 모양으로
  | { kind: 'quote'; text: string; by: string }
  | { kind: 'rows'; rows: Row[] }
  | { kind: 'fact'; label: string; lead: string; value: string; place: string }
);

const ROWS = 3; // 한 쪽에 담는 줄 수. 아래에 칩이 놓인다.

type Item = { text: string; done: boolean };
const entity = (save: Save, key: string) => (save.entities as Record<string, unknown>)[key];
const word = (save: Save, key: string) => {
  const value = entity(save, key);
  return typeof value === 'string' ? value : undefined;
};
export const checklist = (save: Save) => (Array.isArray(entity(save, 'items')) ? (entity(save, 'items') as Item[]) : []);

// 자동으로 저장된 것(Shadowing) 중 옮겨 적을 문장이 있는 것은 문장 카드가 그 저장의 모습이다.
export const isQuoteCard = (save: Save) => save.saveMethod === 'shadowing' && Boolean(save.quote);

// 문장을 어디에서 얻었는지. "Seen on Mia's laptop on …" → "on Mia's laptop"
function quotedFrom(save: Save) {
  const seen = /^Seen (on .+?)(?= on the |\.)/.exec(save.body)?.[1];
  const how = seen ?? (save.kind === 'post' ? `liked on ${save.sourceApp}` : `saved from ${save.sourceApp}`);
  const date = dateParts(save.savedAt);
  return `— ${how}${date ? `, ${date.month} ${date.day}` : ''}`;
}

const day = (iso: string) => {
  const date = dateParts(iso);
  return date ? `${date.month} ${date.day}` : iso;
};
const time = (iso: string) => dateParts(iso)?.time ?? day(iso);
const nights = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

// 표(항공권, 숙소) 한 장의 일정
function schedule(save: Save): Row[] {
  const [, from, to] = /\b([A-Z]{3}) → ([A-Z]{3})\b/.exec(save.body) ?? [];
  const [depart, arrive, back, checkIn, checkOut] = ['depart', 'arrive', 'return', 'checkIn', 'checkOut'].map((key) =>
    word(save, key),
  );
  const rows: Row[] = [];
  if (depart) rows.push({ label: from ? `Depart ${from}` : 'Depart', value: time(depart) });
  if (arrive) rows.push({ label: to ? `Arrive ${to}` : 'Arrive', value: time(arrive) });
  if (back) rows.push({ label: 'Return', value: day(back) });
  if (checkIn) rows.push({ label: 'Check-in', value: day(checkIn) });
  if (checkOut) rows.push({ label: 'Check-out', value: day(checkOut) });
  if (checkIn && checkOut) rows.push({ label: 'Nights', value: String(nights(checkIn, checkOut)) });
  return rows;
}

export const hasSchedule = (save: Save) => schedule(save).length > 0;

// 가격 목록에 쓰는 짧은 이름
const productName = (save: Save) => {
  const name = /sunscreen|beach towel|straw hat|[a-z]+ adapter/i.exec(save.title)?.[0] ?? save.title;
  return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
};

// 글과 숫자로 보여 줄 수 있는 것들. 순서: 문장 → 일정 → 때 → 거리 → 가격 → 할 일
export function factPages(saves: Save[]): Page[] {
  const pages: Page[] = [];
  const rows = (list: { save: Save; row: Row }[]) => {
    const shown = list.slice(0, ROWS);
    if (shown.length) {
      pages.push({ kind: 'rows', saveIds: [...new Set(shown.map((it) => it.save.id))], rows: shown.map((it) => it.row) });
    }
  };

  saves.filter(isQuoteCard).forEach((save) => {
    pages.push({ kind: 'quote', saveIds: [save.id], text: `“${save.quote}”`, by: quotedFrom(save) });
  });
  saves.forEach((save) => rows(schedule(save).map((row) => ({ save, row }))));
  rows(
    saves.flatMap((save) => {
      const when = word(save, 'bestTime');
      return when ? [{ save, row: { label: when, value: placeOf(save)?.name ?? save.title, stacked: true } }] : [];
    }),
  );
  saves.forEach((save) => {
    const distance = word(save, 'distance');
    if (!distance) return;
    const [, lead = '', value = distance] = /^(About )?(.+)$/.exec(distance) ?? [];
    const place = placeOf(save)?.name ?? save.title;
    pages.push({ kind: 'fact', saveIds: [save.id], label: 'Distance', lead: lead.trim(), value, place });
  });
  // 가격은 견줄 것이 둘 이상일 때만 목록으로 만든다.
  const priced = saves.filter((save) => word(save, 'price'));
  if (priced.length > 1) {
    rows(priced.map((save) => ({ save, row: { label: productName(save), value: word(save, 'price')! } })));
  }
  // 남은 일과 끝낸 일을 따로 보인다.
  for (const done of [false, true]) {
    rows(
      saves.flatMap((save) =>
        checklist(save)
          .filter((item) => item.done === done)
          .map((item) => ({ save, row: { label: item.text, value: done ? 'Done' : 'To do', done } })),
      ),
    );
  }
  return pages;
}

export const tilePages = (type: WidgetType, saves: Save[]): Page[] =>
  type === 'shadowing' ? factPages(saves) : saves.map((save) => ({ kind: 'save', saveIds: [save.id] }));

// 그 저장이 담긴 쪽. 같은 저장의 문장과 숫자가 함께 있으면 숫자 쪽을 보인다(화면 대화의 "얼마나 걸려?").
export function pageFor(pages: Page[], saveId: string) {
  const has = (page: Page) => page.saveIds.includes(saveId);
  const exact = pages.findIndex((page) => has(page) && page.kind !== 'quote');
  return exact >= 0 ? exact : pages.findIndex(has);
}
