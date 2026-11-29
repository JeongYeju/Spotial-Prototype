import { describe, expect, it } from 'vitest';
import data from '../data/olivia.json';
import { askScreen, type Intent } from './ask';
import { getSaves } from './compose';

const screen = (id: string) => ({ saves: getSaves(data.spotlights.find((it) => it.id === id)!.saveIds), source: false });
const one = (id: string) => ({ saves: getSaves([id]), source: true });
const kit = screen('sp_kit');
const bondi = screen('sp_bondi');

// 의도마다 정답 발화 하나와 변형 둘
const CASES: [Intent, ReturnType<typeof screen>, string[]][] = [
  ['price', kit, ['선크림 얼마였지?', '썬크림 가격 알려줘', 'How much is the sunscreen?']],
  ['todo', kit, ['아직 안 한 거 뭐야?', '체크리스트에 남은 거 있어?', "What's still unchecked?"]],
  ['tip', kit, ['팁 있었나?', '주의할 거 알려줘', 'Any tips here?']],
  ['distance', bondi, ['여기 거리가 얼마야?', '걸으면 얼마나 걸려?', 'How far is it?']],
  ['person', bondi, ['미아가 뭐라고 했지?', '미아 조언 보여줘', 'What did Mia say?']],
  ['front', bondi, ['지도 먼저 보여줘', '맵을 맨 위로 올려', 'Show the map first']],
  ['reset', bondi, ['원래대로 해줘', '처음대로 돌려놔', 'Put it back']],
  ['when', one('sv_025'), ['이거 언제 저장했지?', '저장한 날짜 알려줘', 'When did I save this?']],
  ['app', one('sv_025'), ['어느 앱에서 저장한 거야?', '출처가 어디야?', 'Which app is this from?']],
  ['place', one('sv_007'), ['여기 어디야?', '장소 알려줘', 'Where is this?']],
  ['content', one('sv_024'), ['뭐라고 써 있어?', '내용 알려줘', 'What does it say?']],
];

describe('화면에 대한 질문', () => {
  CASES.forEach(([intent, context, utterances]) => {
    it(`${intent}: ${utterances[0]}`, () => {
      utterances.forEach((utterance) => {
        const answer = askScreen(utterance, context);
        expect([utterance, answer.intent, answer.status]).toEqual([utterance, intent, 'answered']);
      });
    });
  });

  it('답은 저장에 적힌 값으로만 만든다', () => {
    expect(askScreen('선크림 얼마야', kit)).toMatchObject({
      query: 'How much is the sunscreen?',
      reply: '$18, not ordered yet.',
      focus: ['sv_033'],
    });
    expect(askScreen('안 한 거 뭐야', kit).reply).toBe('Still to do: Sunscreen SPF 50+, Beach towel, Souvenir for Jordan.');
    expect(askScreen('미아가 뭐랬지', bondi)).toMatchObject({
      reply: 'Mia said, “Do it early, it gets crowded after 10.”',
      focus: ['sv_024'],
    });
    expect(askScreen('거리 알려줘', bondi).reply).toBe('Bondi to Coogee Coastal Walk · About 6 km');
    expect(askScreen('언제 저장했어', one('sv_025')).reply).toBe('Saved on 26 Nov 2026 from Maps.');
  });

  it('알아들은 말은 정해 둔 영어 문장으로 보여 준다', () => {
    expect(askScreen('지도 먼저 보여줘', bondi)).toMatchObject({ query: 'Show the map first.', front: ['map'] });
  });

  it('이 화면에 없는 것은 없다고 한다', () => {
    expect(askScreen('선크림 얼마야', bondi)).toMatchObject({ status: 'missing', focus: [] });
    expect(askScreen('영상 먼저', kit).status).toBe('missing');
  });

  it('못 알아들으면 쓴 말을 그대로 보여 주고 되묻는다', () => {
    expect(askScreen('오늘 기분 어때', kit)).toMatchObject({ status: 'unknown', query: '오늘 기분 어때' });
  });

  it('Source View에서는 배치를 바꾸지 않는다', () => {
    expect(askScreen('지도 먼저 보여줘', one('sv_025')).front).toBeUndefined();
  });
});
