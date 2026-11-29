// 입력창의 "Ask or rearrange": 지금 보는 화면(이 Spotlight의 저장, Source View에서는 그 저장)에 대해 묻고
// 배치를 바꾼다. 생성형 AI 없이, 정해 둔 질문을 말마디로 알아듣고 저장에 적힌 값만으로 답한다.
// 다른 Spotlight를 찾아오는 일은 바이브토크가 한다(src/vibe).
import data from '../data/olivia.json';
import { dateParts, placeOf, widgetFor } from './compose';
import type { Save, WidgetType } from './types';

export type Intent =
  | 'front' // 어떤 종류를 맨 위로
  | 'reset'
  | 'distance'
  | 'price'
  | 'todo'
  | 'person'
  | 'tip'
  | 'when'
  | 'app'
  | 'place'
  | 'content';

export type Answer = {
  status: 'answered' | 'missing' | 'unknown';
  intent: Intent | null;
  query: string; // 화면에 보일 내 말. 알아들으면 정해 둔 영어 문장, 아니면 쓴 그대로
  reply: string; // Spot의 말
  focus: string[]; // 또렷하게 둘 저장
  front?: WidgetType[] | 'reset'; // 타일 재배열
};

type Item = { words: string[]; label: string; types: WidgetType[] };

// 맨 위로 올릴 수 있는 것
const TARGETS: Item[] = [
  { words: ['지도', '맵', 'map'], label: 'map', types: ['map'] },
  { words: ['영상', '비디오', 'video'], label: 'videos', types: ['video'] },
  { words: ['노트', '메모', '메시지', 'note', 'message'], label: 'notes', types: ['note', 'memo'] },
  { words: ['기사', '아티클', '블로그', 'article'], label: 'articles', types: ['article'] },
  { words: ['사진', '이미지', 'photo', 'image'], label: 'photos', types: ['image'] },
  { words: ['살것', '살거', '사야', '쇼핑', '상품', '준비물', 'buy', 'shopping'], label: 'things to buy', types: ['circle', 'shadowing'] },
];
const MOVE = ['먼저', '앞으로', '앞에', '위로', '맨위', '올려', '만보여', '모아', 'first', 'ontop', 'totop'];
const RESET = ['원래대로', '처음대로', '원상태', '되돌려', '다시원래', 'reset', 'originalorder', 'putitback'];

// 이름으로 부를 수 있는 상품. label은 화면에 보일 질문에 쓰는 짧은 이름
const PRODUCTS: { words: string[]; matches: RegExp; label: string }[] = [
  { words: ['선크림', '썬크림', '선블록', '자외선차단', 'sunscreen'], matches: /sunscreen/i, label: 'sunscreen' },
  { words: ['타월', '타올', '수건', 'towel'], matches: /towel/i, label: 'towel' },
  { words: ['모자', '햇', 'hat'], matches: /\bhat\b/i, label: 'hat' },
];

const UNSEEN = "I don't see that on this screen.";
const UNKNOWN = "I didn't catch that. Ask about what's on this screen.";

const normalize = (text: string) => text.toLowerCase().replace(/[\s.,!?~'"…·-]/g, '');
const has = (text: string, words: string[]) => words.some((word) => text.includes(normalize(word)));
const ids = (saves: Save[]) => saves.map((save) => save.id);
const entity = (save: Save, key: string) => (save.entities as Record<string, unknown>)[key];

type Context = {
  saves: Save[]; // 지금 화면의 저장. Source View에서는 하나
  source: boolean; // Source View인가
};

export function askScreen(raw: string, { saves, source }: Context): Answer {
  const text = normalize(raw);
  const answer = (intent: Intent, query: string, reply: string, focus: Save[] = [], front?: Answer['front']): Answer => ({
    status: 'answered',
    intent,
    query,
    reply,
    focus: ids(focus),
    front,
  });
  const missing = (intent: Intent, query: string): Answer => ({
    status: 'missing',
    intent,
    query,
    reply: UNSEEN,
    focus: [],
  });

  // 배치 바꾸기(Full에서만)
  if (!source) {
    if (has(text, RESET)) return answer('reset', 'Put it back.', 'Back to the original order.', [], 'reset');
    const target = TARGETS.find((item) => has(text, item.words));
    if (target && has(text, MOVE)) {
      const query = `Show the ${target.label} first.`;
      const found = saves.filter((save) =>
        target.label === 'things to buy'
          ? save.kind === 'product' || save.kind === 'todo'
          : target.types.includes(widgetFor(save)),
      );
      return found.length
        ? answer('front', query, `Moved the ${target.label} to the top.`, found, target.types)
        : missing('front', query);
    }
  }

  // 거리("얼마나 걸려"가 가격의 "얼마"로 읽히지 않게 가격보다 먼저)
  if (has(text, ['거리', '얼마나걸', '얼마나멀', '몇키로', '몇킬로', 'distance', 'howfar', 'howlong'])) {
    const found = saves.filter((save) => typeof entity(save, 'distance') === 'string');
    const [first] = found;
    return first
      ? answer('distance', 'How far is it?', `${first.title} · ${entity(first, 'distance')}`, found)
      : missing('distance', 'How far is it?');
  }

  const priced = saves.filter((save) => typeof entity(save, 'price') === 'string');
  const named = PRODUCTS.find((item) => has(text, item.words));
  if (has(text, ['얼마', '가격', '비용', 'price', 'howmuch', 'cost'])) {
    const wanted = named ? priced.filter((save) => named.matches.test(save.title)) : priced;
    const query = named ? `How much is the ${named.label}?` : 'How much are these?';
    if (!wanted.length) return missing('price', query);
    const [first] = wanted;
    const reply =
      wanted.length === 1
        ? `${entity(first, 'price')}${entity(first, 'purchased') === false ? ', not ordered yet' : ''}.`
        : wanted.map((save) => `${save.title} ${entity(save, 'price')}`).join(' · ');
    return answer('price', query, reply, wanted);
  }

  if (has(text, ['안한', '안했', '안산', '남은', '남았', '체크', '할일', 'unchecked', 'todo', 'stillleft', 'whatsleft'])) {
    const lists = saves.filter((save) => Array.isArray(entity(save, 'items')));
    if (!lists.length) return missing('todo', "What's still unchecked?");
    const open = lists.flatMap((save) =>
      (entity(save, 'items') as { text: string; done: boolean }[]).filter((item) => !item.done),
    );
    const reply = open.length
      ? `Still to do: ${open.map((item) => item.text).join(', ')}.`
      : 'Everything on your list is checked.';
    return answer('todo', "What's still unchecked?", reply, lists);
  }

  const person = data.people.find((it) => has(text, PEOPLE[it.id] ?? []));
  if (person) {
    const query = `What did ${person.name} say?`;
    const theirs = saves.filter((save) => entity(save, 'recommendedBy') === person.id && save.quote);
    // 직접 받은 메시지를 먼저 말한다.
    const [first] = [...theirs].sort((a, b) => Number(b.kind === 'message') - Number(a.kind === 'message'));
    // 말한 그 저장의 타일만 또렷하게 한다.
    return first ? answer('person', query, `${person.name} said, “${first.quote}”`, [first]) : missing('person', query);
  }

  if (has(text, ['팁', '조언', '주의', 'tip', 'advice'])) {
    const [tip] = saves.filter((save) => save.kind === 'memo' && save.quote);
    return tip ? answer('tip', 'Any tips here?', `“${tip.quote}”`, [tip]) : missing('tip', 'Any tips here?');
  }

  // 여기부터는 저장 하나를 보고 있을 때의 질문
  const [save] = saves;
  if (source && save) {
    const date = dateParts(save.savedAt);
    if (has(text, ['언제', '날짜', 'when']) && date) {
      return answer('when', 'When did I save this?', `Saved on ${date.day} ${date.month} ${date.year} from ${save.sourceApp}.`, [save]);
    }
    if (has(text, ['어느앱', '무슨앱', '어디서저장', '어디에서저장', '출처', 'whichapp', 'wherefrom'])) {
      return answer('app', 'Which app is this from?', `From ${save.sourceApp}.`, [save]);
    }
    if (has(text, ['어디', '장소', '위치', 'where'])) {
      const place = placeOf(save);
      if (!place) return missing('place', 'Where is this?');
      const area = place.area && place.area !== place.name ? `, ${place.area}` : '';
      return answer('place', 'Where is this?', `${place.name}${area}.`, [save]);
    }
    if (has(text, ['뭐라', '내용', '무슨말', '요약', '뭐야', 'whatdoesitsay', 'whatsthis', 'about'])) {
      return answer('content', 'What does it say?', save.quote ? `“${save.quote}”` : save.body, [save]);
    }
  }

  return { status: 'unknown', intent: null, query: raw.trim(), reply: UNKNOWN, focus: [] };
}

const PEOPLE: Record<string, string[]> = {
  pe_jordan: ['조던', 'jordan'],
  pe_mia: ['미아', 'mia'],
  pe_mom: ['엄마', '어머니', 'mom'],
};
