// 바이브토크가 고른 질문(cardId)으로 Full을 다시 구성한다.
import data from '../data/olivia.json';
import type { Spotlight } from './types';

// 질문마다 보여 줄 Spotlight. 데이터에 연결 정보가 없어 여기에서 정한다.
export const SPOTLIGHT_FOR_CARD: Record<string, string> = {
  gq_01: 'sp_eat',
  gq_02: 'sp_bondi',
  gq_03: 'sp_harbour',
  gq_04: 'sp_harbour',
  gq_05: 'sp_jordan',
  gq_06: 'sp_quay',
  gq_07: 'sp_kit',
  gq_08: 'sp_prep',
};

// 질문의 답이 되는 저장을 앞에 두어 타일에 먼저 보이게 한다. Spotlight에 없던 답도 더한다.
export function rearrange(cardId: string): Spotlight | null {
  const spotlight = data.spotlights.find((item) => item.id === SPOTLIGHT_FOR_CARD[cardId]);
  const query = data.guideQueries.find((item) => item.id === cardId);
  if (!spotlight || !query) return null;
  const asked = query.modules.flatMap((module) => module.saveIds);
  return { ...spotlight, saveIds: [...new Set([...asked, ...spotlight.saveIds])] };
}
