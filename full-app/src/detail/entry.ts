import data from '../data/olivia.json';

const DEV_SPOTLIGHT = 'sp_harbour'; // /full 확인용 기본 화면

// 화면은 하나다. 주소는 처음 모습만 정한다.
// /full은 Spotlight부터, 그 밖(/, /vibe)은 전시의 시작 화면인 바이브토크부터.
export function entryOf(pathname: string, search: string) {
  const startsWithVibe = pathname.replace(/\/+$/, '') !== '/full';
  const id = new URLSearchParams(search).get('id');
  // 바이브토크로 시작하면 지도에서 들어온 맥락의 Spotlight가 뒤에 있다(닫으면 보인다).
  const fallback = startsWithVibe ? data.entryContexts.maps.spotlightId : DEV_SPOTLIGHT;
  const find = (cardId: string | null) => data.spotlights.find((item) => item.id === cardId);
  return { startsWithVibe, card: find(id) ?? find(fallback)! };
}
