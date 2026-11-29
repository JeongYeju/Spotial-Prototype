import data from '../data/olivia.json';
import type { Page } from './genUi';

export type Save = (typeof data.saves)[number];
export type Spotlight = (typeof data.spotlights)[number];

export type WidgetType = 'note' | 'map' | 'article' | 'video' | 'shadowing' | 'image' | 'memo' | 'circle';
export type Chunk = {
  id: string;
  type: WidgetType;
  saveIds: string[];
  pages?: Page[]; // 타일에 담는 쪽. 없으면 저장에서 만든다(genUi.ts의 tilePages).
  // 화면 대화에 따른 자리와 모습(compose.ts의 arrangeChunks)
  lead?: boolean; // 맨 위에 놓는다.
  faceId?: string; // 타일에 보일 저장
  dim?: boolean; // 뒤로 물러난다.
};

// 상세 갤러리로 가는 묶음. 상단 이미지(hero)와 구성 설명의 Screenshots는 id의 끝으로 구분한다.
export type GalleryKind = 'hero' | 'screenshots';

// coverSaveId: 상단에 보일 이미지(마지막으로 본 이미지). 없으면 heroSaveId.
export type SpotlightCard = Spotlight & { coverSaveId?: string };

// 팀 합의 인터페이스(바꾸지 않는다).
export type SpotlightFullProps = {
  card: SpotlightCard;
  chunks: Chunk[];
  onSelectChunk: (chunk: Chunk) => void;
  onOpenVibe?: () => void;
};

export type Size = { w: number; h: number }; // 440폭 피그마 단위

export type WidgetProps = {
  save: Save; // 타일에 보이는 대표 저장
  saves: Save[]; // 묶인 저장 전체
  page?: Page; // 지금 그리는 쪽의 내용(genUi.ts)
  size: Size;
  theme: string; // spotlight.theme
};
