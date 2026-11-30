// Feed·Summary 카드의 바탕. Full의 타일과 같은 그라디언트(detail/field.ts)를 Spotlight의 테마색으로 그려,
// 피드 → 써머리 → Full이 하나의 색으로 이어진다. 위는 라임, 아래는 대표 이미지의 색이다.
import data from './data/olivia.json';
import { themeField } from './detail/field';

const SCALE = 0.5; // 부드러운 그라디언트라 작게 그려도 같다.

(window as Window & { spotialCardField?: (id: string) => string | null }).spotialCardField = (id) => {
  const spotlight = data.spotlights.find((item) => item.id === id);
  return spotlight ? themeField(spotlight.theme, SCALE) : null;
};
