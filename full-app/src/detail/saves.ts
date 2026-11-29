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
