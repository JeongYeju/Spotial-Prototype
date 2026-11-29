import { useEffect, useRef } from 'react';
// bg.svg(안쪽 그림자와 흐림)를 PC에서 1.5배로 그려 둔 것. 아이폰 Safari는 큰 SVG 필터를 그리지 못해 테두리 빛이 사라진다.
// bg.svg를 바꾸면 이 PNG도 다시 만든다.
import bg from './assets/bg.png';

// 가장자리마다 한 겹씩. axis는 빛이 화면 안쪽으로 두꺼워지는 축.
const EDGES = [
  { name: 'top', axis: 'Y' },
  { name: 'right', axis: 'X' },
  { name: 'bottom', axis: 'Y' },
  { name: 'left', axis: 'X' },
];
const MAX_SWELL = 0.9; // 가장 크게 말할 때 두께가 늘어나는 비율
const AMBIENT = 0.5; // 인사말이 올라오는 동안의 숨. 말할 때의 절반

const RELEASE_S = 0.7; // 말이 멈춘 뒤 가라앉는 시간
const ATTACK_S = 0.12; // 말에 반응해 차오르는 시간
const FOLLOW_S = 0.16; // 각 가장자리가 새 랜덤 값을 따라가는 시간

const approach = (from: number, to: number, dt: number, seconds: number) =>
  from + (to - from) * (1 - Math.exp(-dt / seconds));

type Props = {
  speech: string;
  breatheMs?: number; // 말이 없어도 약하게 숨쉬는 시간
  breatheKey?: number; // 바뀌면 그 시간을 처음부터 다시 센다.
  breathePace?: number; // 숨이 끝난 뒤 가라앉는 시간에 곱하는 값
};

// speech가 바뀔 때마다 힘을 얻어 숨쉬고, 조용하면 피그마의 정지 화면으로 돌아간다.
// 마이크 음량 대신 전사 변화를 쓴다: iOS에서 getUserMedia를 함께 열면 음성인식이 방해받을 수 있다.
export function Glow({ speech, breatheMs = 0, breatheKey = 0, breathePace = 1 }: Props) {
  const layers = useRef<(HTMLImageElement | null)[]>([]);
  const motion = useRef({
    frame: 0,
    time: 0,
    drive: 0,
    energy: 0,
    heard: 0,
    breatheUntil: 0,
    release: RELEASE_S,
    edges: EDGES.map(() => ({ value: 0, target: 0, until: 0 })),
  });

  const step = (now: number) => {
    const state = motion.current;
    const dt = Math.min((now - state.time) / 1000, 0.05);
    state.time = now;
    state.drive *= Math.exp(-dt / state.release);
    const breathing = now < state.breatheUntil;
    if (breathing) state.drive = Math.max(state.drive, AMBIENT);
    state.energy = approach(state.energy, state.drive, dt, ATTACK_S);
    const resting = !breathing && state.drive < 0.005 && state.energy < 0.005;

    state.edges.forEach((edge, i) => {
      if (now >= edge.until) {
        edge.target = 0.15 + Math.random() * 0.85;
        edge.until = now + 180 + Math.random() * 420;
      }
      edge.value = approach(edge.value, edge.target, dt, FOLLOW_S);

      const layer = layers.current[i];
      if (!layer) return;
      const swell = resting ? 0 : state.energy * edge.value;
      // transform-origin이 화면 모서리라서 바깥 경계는 그대로이고 안쪽만 번진다.
      layer.style.opacity = String(swell);
      layer.style.transform = `scale${EDGES[i].axis}(${1 + swell * MAX_SWELL})`;
    });

    state.frame = resting ? 0 : requestAnimationFrame(step);
  };

  const wake = () => {
    const state = motion.current;
    if (state.frame) return;
    state.time = performance.now();
    state.frame = requestAnimationFrame(step);
  };

  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const state = motion.current;
    const added = Math.abs(speech.length - state.heard);
    state.heard = speech.length;
    if (!speech || still()) return;

    state.release = RELEASE_S;
    state.drive = Math.min(1, state.drive + 0.45 + added * 0.06);
    wake();
  }, [speech]);

  // 끝나면 말이 멈췄을 때처럼 서서히 가라앉는다.
  useEffect(() => {
    const state = motion.current;
    if (!breatheMs || still()) return;
    state.breatheUntil = performance.now() + breatheMs;
    state.release = RELEASE_S * breathePace;
    wake();
    return () => {
      state.breatheUntil = 0;
    };
  }, [breatheMs, breatheKey]);

  useEffect(
    () => () => {
      cancelAnimationFrame(motion.current.frame);
      motion.current.frame = 0;
    },
    [],
  );

  return (
    <div className="vt-glow" aria-hidden="true">
      <img className="vt-bg" src={bg} alt="" />
      {/* 홈 화면 앱에서 iOS가 위에 덮는 어두운 층을 상쇄한다(VibeTalk.css). */}
      <img className="vt-bg vt-bg-lift" src={bg} alt="" />
      {EDGES.map((edge, i) => (
        <img
          key={edge.name}
          ref={(element) => {
            layers.current[i] = element;
          }}
          className={`vt-bg vt-bg-edge vt-bg-${edge.name}`}
          src={bg}
          alt=""
        />
      ))}
    </div>
  );
}
