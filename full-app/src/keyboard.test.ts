import { describe, expect, it } from 'vitest';
import { coverInFrame, expectedKeyboard, keyboardCover, park } from './keyboard';

const phone = { layoutHeight: 932, visualHeight: 932, scale: 1 };

describe('키보드', () => {
  it('닫혀 있으면 가린 높이가 없다', () => {
    expect(keyboardCover(phone)).toBe(0);
    expect(keyboardCover({ ...phone, visualHeight: 880 })).toBe(0);
  });

  it('열리면 아래에서 가린 높이를 알려 준다', () => {
    expect(keyboardCover({ ...phone, visualHeight: 520 })).toBe(412);
  });

  it('확대해서 보이는 영역이 줄어든 것은 키보드가 아니다', () => {
    expect(keyboardCover({ ...phone, visualHeight: 520, scale: 1.8 })).toBe(0);
  });
});

describe('다른 화면 안의 창(Feed 안의 Full)', () => {
  const full = { bottom: 932, height: 932, innerHeight: 932 };

  it('바깥 화면의 키보드만큼 올린다', () => {
    expect(coverInFrame({ ...phone, visualHeight: 520 }, full)).toBe(412);
    expect(coverInFrame(phone, full)).toBe(0);
  });

  it('창이 화면 아래 끝까지 오지 않으면 가려진 부분만 센다', () => {
    expect(coverInFrame({ ...phone, visualHeight: 520 }, { bottom: 900, height: 868, innerHeight: 868 })).toBe(380);
    expect(coverInFrame({ ...phone, visualHeight: 520 }, { bottom: 500, height: 400, innerHeight: 400 })).toBe(0);
  });

  it('줄여 보이는 창은 창 안의 길이로 바꾼다', () => {
    expect(coverInFrame({ ...phone, visualHeight: 520 }, { bottom: 932, height: 466, innerHeight: 932 })).toBe(824);
  });

  it('키보드가 없으면 창이 화면보다 길어도 올리지 않는다', () => {
    expect(coverInFrame(phone, { bottom: 1030, height: 1030, innerHeight: 1030 })).toBe(0);
  });
});

describe('키보드가 올라오기 전의 예상 높이', () => {
  it('지난번에 본 높이를 쓴다', () => {
    expect(expectedKeyboard(932, 390)).toBe(390);
  });

  it('본 적이 없거나 그럴듯하지 않으면 화면의 42%', () => {
    expect(expectedKeyboard(932, 0)).toBe(391);
    expect(expectedKeyboard(932, 90)).toBe(391);
    expect(expectedKeyboard(932, 700)).toBe(391);
  });
});


describe('iOS가 화면을 밀지 않게 입력칸 숨기기', () => {
  const field = () => {
    const marks = new Set<string>();
    const standIns: { value: string; readOnly: boolean }[] = [];
    const element = {
      marks,
      standIns,
      value: '쓰던 글',
      style: { transform: '' },
      setAttribute: (name: string) => marks.add(name),
      removeAttribute: (name: string) => marks.delete(name),
      getBoundingClientRect: () => ({ top: 880 }),
      cloneNode: () => ({
        value: '',
        readOnly: false,
        tabIndex: 0,
        style: { pointerEvents: '' },
        setAttribute: () => {},
        remove() {
          standIns.splice(standIns.indexOf(this), 1);
        },
      }),
      after: (node: { value: string; readOnly: boolean }) => standIns.push(node),
    };
    return element;
  };

  it('투명하게 해 화면 위쪽에 두었다가 제자리로 돌린다', () => {
    const element = field();
    const back = park(element as unknown as HTMLTextAreaElement);
    expect(element.marks.has('data-parked')).toBe(true);
    expect(element.style.transform).toBe('translateY(-800px)');
    // 같은 글을 보여 주는 대역이 제자리에 선다.
    expect(element.standIns).toMatchObject([{ value: '쓰던 글', readOnly: true }]);
    back();
    expect(element.standIns).toHaveLength(0);
    expect(element.marks.size).toBe(0);
    expect(element.style.transform).toBe('');
  });
});
