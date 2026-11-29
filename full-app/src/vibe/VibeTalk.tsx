import { useEffect, useRef, useState, type CSSProperties } from 'react';
import closeIcon from './assets/close.svg';
import retryIcon from './assets/retry.svg';
import labelIcon from './assets/spot-label.svg';
import data from '../data/olivia.json';
import { querySpans } from './chips';
import { Controls, type ControlsLayout } from './Controls';
import { Glow } from './Glow';
import { Floor } from './Floor';
import { Greeting } from './Greeting';
import { introTiming } from './greetingTiming';
import { LONG_QUERIES } from './longQueries';
import { matchUtterance, rankCandidates } from './match';
import { Notice } from './Notice';
import { noiseImage } from './noise';
import { getSpeechRecognition, type SpeechRecognitionLike } from './speech';
import { RiseText } from './Rise';
import { QueryText, SpokenText } from './Transcript';
import { queryStep, riseSettleMs } from './typeMotion';
import type { GuideQuery, MatchResult, VibeContext } from './types';
import './VibeTalk.css';

type Status = 'intro' | 'idle' | 'listening' | 'thinking' | 'spotializing' | 'clarify';
type Matched = Extract<MatchResult, { status: 'matched' }>;

type Props = {
  context: VibeContext;
  candidates: GuideQuery[];
  onMatch: (result: Matched) => void;
  // 닫기를 누르거나, 새 질문을 시작해 직전 매칭 결과를 버릴 때 호출한다.
  onCancel: () => void;
};

const INTRO = introTiming(data.persona.name);
const SILENCE_MS = 1500; // 말이 멈춘 뒤 인식을 끝내기까지
const NO_RESPONSE_MS = 10000; // 인식기가 아무 반응이 없을 때(홈 화면 앱 모드 등)
const STOP_GRACE_MS = 2000; // stop() 뒤에 onend가 오지 않을 때
const THINKING_MS = 1200; // 매칭이 바로 끝나도 생각 중 화면은 이만큼 보여 준다
const LEAVE_MS = 300; // 원문이 흐려지며 사라지는 시간
const FIRST_CHIP_MS = 300; // 영어 문장이 자리 잡은 뒤 첫 칩까지
const CHIP_INTERVAL_MS = 140;
const SETTLE_MS = 800; // 마지막 칩 뒤 칩만 남기 시작하기까지
const HANDOFF_MS = 3200; // 마지막 칩 뒤 결과를 넘기기까지

// 못 알아들었을 때 비슷한 후보가 모자라면 채우는 예시 질문(사양 12장 순서).
const EXAMPLE_IDS = ['gq_01', 'gq_02', 'gq_05'];

// CSS에서 쓰는 값: 칩의 입자 질감과 인트로에서 로고가 뜨는 때.
const STYLE = {
  '--vt-noise': noiseImage(),
  '--logo-delay': `${INTRO.logoAt}ms`,
  '--logo-duration': `${INTRO.logoMs}ms`,
} as CSSProperties;

const NOT_HEARD = "I didn't hear anything. Tap the mic or type.";
const NOT_UNDERSTOOD = "I didn't quite catch that. Try again, type it out, or try asking...";

function errorNotice(reason: string) {
  if (reason === 'no-speech' || reason === 'timeout') return NOT_HEARD;
  if (reason === 'not-allowed') return 'Microphone access is off. Type your question instead.';
  if (reason === 'audio-capture') return 'No microphone found. Type your question instead.';
  if (reason === 'network') return "Voice input can't connect right now. Type your question instead.";
  return "Voice input isn't available. Type your question instead.";
}

// 전사 오류를 가를 때 쓴다: 마이크가 어디까지 받았는지.
type Heard = 'nothing' | 'audio' | 'sound' | 'speech';
type Session = { recognition: SpeechRecognitionLike; transcript: string; stopping: boolean; heard: Heard };

export function VibeTalk({ context, candidates, onMatch, onCancel }: Props) {
  const [status, setStatus] = useState<Status>('intro');
  const [introInput, setIntroInput] = useState(false);
  const [introRun, setIntroRun] = useState(0); // X를 누를 때마다 인트로를 처음부터
  const [spoken, setSpoken] = useState('');
  const [matched, setMatched] = useState<Matched | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [chips, setChips] = useState(0);
  const [settled, setSettled] = useState(false); // 칩만 남은 상태
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [suggestions, setSuggestions] = useState<GuideQuery[]>([]);
  const [round, setRound] = useState(0); // 새 질문마다 글자 모션을 처음부터
  const timer = useRef<number | undefined>(undefined);
  const session = useRef<Session | null>(null);
  const input = useRef<HTMLInputElement | null>(null);
  const handedOff = useRef(false); // 결과를 onMatch로 넘겼는지

  // 타이머는 한 번에 하나만 필요하다: 새로 걸면 이전 것은 무효.
  const schedule = (run: () => void, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(run, ms);
  };

  // session을 먼저 비워서, abort 뒤에 늦게 오는 이벤트가 무시되게 한다.
  const closeSession = () => {
    window.clearTimeout(timer.current);
    const current = session.current;
    session.current = null;
    current?.recognition.abort();
  };

  useEffect(() => closeSession, []);

  // 인트로는 화면을 처음 열 때와 X를 누를 때. 도중에 마이크를 누르면 바로 듣기로 넘어간다.
  useEffect(() => {
    if (status !== 'intro') return;
    const field = window.setTimeout(() => setIntroInput(true), INTRO.inputAt);
    const end = window.setTimeout(() => setStatus('idle'), INTRO.end);
    return () => {
      window.clearTimeout(field);
      window.clearTimeout(end);
    };
  }, [status, introRun]);

  // 실패한 뒤에는 바로 입력할 수 있게 한다(아이폰은 키보드까지는 안 올라올 수 있다).
  useEffect(() => {
    if (notice) input.current?.focus({ preventScroll: true });
  }, [notice]);

  // 진행 중인 것을 멈추고 직전 결과를 지운다.
  const reset = () => {
    closeSession();
    // 넘긴 결과가 있을 때만 버렸다고 알린다. 넘기기 전에 다시 물으면 부모는 알 것이 없다.
    if (handedOff.current) onCancel();
    handedOff.current = false;
    setStatus('idle');
    setSpoken('');
    setMatched(null);
    setLeaving(false);
    setChips(0);
    setSettled(false);
    setNotice('');
    setSuggestions([]);
    setRound((value) => value + 1);
  };

  const failTranscription = (reason: string) => {
    const heard = session.current?.heard ?? 'nothing';
    closeSession();
    console.warn('[vibe] transcription_error', {
      reason,
      heard,
      secureContext: window.isSecureContext,
      standalone: window.matchMedia('(display-mode: standalone)').matches,
    });
    setStatus('idle');
    setSpoken('');
    setNotice(errorNotice(reason));
  };

  // 영어 질의를 올려 보여 준 뒤 칩을 하나씩 만들고, 칩만 남긴 다음 결과를 넘긴다.
  // text는 화면에 올릴 문장. 넘기는 결과는 바꾸지 않는다.
  const spotialize = (result: Matched, text = result.query_en) => {
    setSpoken('');
    setSuggestions([]);
    setNotice('');
    setLeaving(false);
    setChips(0);
    setSettled(false);
    setMatched({ ...result, query_en: text });
    setStatus('spotializing');

    const total = querySpans(result.cardId, text).length;
    const showChip = (count: number) => {
      setChips(count);
      if (count < total) schedule(() => showChip(count + 1), CHIP_INTERVAL_MS);
      else {
        schedule(() => {
          setSettled(true);
          schedule(() => {
            handedOff.current = true;
            onMatch(result);
          }, HANDOFF_MS - SETTLE_MS);
        }, SETTLE_MS);
      }
    };
    schedule(() => showChip(1), riseSettleMs(text, queryStep(text)) + FIRST_CHIP_MS);
  };

  const resolve = (transcript: string) => {
    const result = matchUtterance({ transcript, context, candidates });
    setStatus('thinking');
    setSpoken(transcript);

    schedule(() => {
      if (result.status === 'matched') {
        setLeaving(true);
        return schedule(() => spotialize(result), LEAVE_MS);
      }
      const ranked = rankCandidates(transcript, candidates).filter((entry) => entry.score > 0);
      console.warn('[vibe] match_failure', {
        transcript,
        ranked: ranked.slice(0, 3).map((entry) => ({ id: entry.candidate.id, score: entry.score })),
      });
      const examples = candidates.filter((candidate) => EXAMPLE_IDS.includes(candidate.id));
      const picks = new Set([...ranked.map((entry) => entry.candidate), ...examples]);
      setSuggestions([...picks].slice(0, 3));
      setSpoken('');
      setNotice(NOT_UNDERSTOOD);
      setStatus('clarify');
    }, THINKING_MS);
  };

  const finishListening = () => {
    const current = session.current;
    if (!current) return;
    const transcript = current.transcript.trim();
    if (!transcript) return failTranscription('no-speech');
    closeSession();
    resolve(transcript);
  };

  const stopListening = () => {
    const current = session.current;
    if (!current || current.stopping) return;
    current.stopping = true;
    schedule(finishListening, STOP_GRACE_MS);
    current.recognition.stop();
  };

  // iOS Safari는 사용자 탭 안에서 동기로 start()를 불러야 한다.
  const startListening = () => {
    reset();
    input.current?.blur();

    const Recognition = getSpeechRecognition();
    if (!Recognition) return failTranscription('unsupported');

    const recognition = new Recognition();
    recognition.lang = 'ko-KR';
    recognition.interimResults = true;
    // 문장 중간에 잠깐 쉬어도 이어서 듣고, 끝은 SILENCE_MS로 판단한다.
    recognition.continuous = true;

    const current: Session = { recognition, transcript: '', stopping: false, heard: 'nothing' };
    const isCurrent = () => session.current === current;
    const waitForResponse = () => {
      if (isCurrent() && !current.transcript && !current.stopping) {
        schedule(() => failTranscription('timeout'), NO_RESPONSE_MS);
      }
    };

    recognition.onstart = waitForResponse;
    recognition.onaudiostart = () => {
      current.heard = 'audio';
      waitForResponse();
    };
    recognition.onsoundstart = () => {
      current.heard = 'sound';
    };
    recognition.onspeechstart = () => {
      current.heard = 'speech';
    };
    recognition.onresult = (event) => {
      if (!isCurrent()) return;
      current.transcript = Array.from(event.results, (result) => result[0].transcript).join('');
      setSpoken(current.transcript.trimStart());
      if (!current.stopping) schedule(stopListening, SILENCE_MS);
    };
    recognition.onerror = ({ error }) => {
      if (!isCurrent()) return;
      if (current.transcript.trim() || current.stopping) finishListening();
      else failTranscription(error);
    };
    recognition.onend = () => {
      if (isCurrent()) finishListening();
    };

    session.current = current;
    setStatus('listening');
    waitForResponse();
    try {
      recognition.start();
    } catch (error) {
      failTranscription(error instanceof Error ? error.name : 'start-failed');
    }
  };

  const submitDraft = () => {
    const transcript = draft.trim();
    if (!transcript) return;
    reset();
    setDraft('');
    input.current?.blur();
    resolve(transcript);
  };

  const close = () => {
    reset();
    setDraft('');
    input.current?.blur();
    setIntroInput(false);
    setIntroRun((value) => value + 1);
    setStatus('intro');
    onCancel();
  };

  const solo = status === 'listening' || (status === 'intro' && !introInput);
  const layout: ControlsLayout = solo ? 'solo' : status === 'thinking' ? 'triple' : 'split';
  const label = status === 'thinking' ? 'Spotial is thinking' : status === 'spotializing' ? 'Spotializing' : '';

  return (
    <div className="vt" data-status={status} style={STYLE}>
      {/* 인사말이 올라오는 동안에도 가장자리가 약하게 숨쉰다. */}
      <Glow
        speech={status === 'listening' ? spoken : ''}
        breatheMs={status === 'intro' ? INTRO.textEnd : 0}
        breatheKey={introRun}
        breathePace={INTRO.pace}
      />
      {/* 키보드 뒤의 빛(VibeTalk.css). 평소에는 보이지 않는다. */}
      <div className="vt-underlight" aria-hidden="true" />
      <div className="vt-blur" />
      {status === 'spotializing' && <Floor shown={settled} />}

      <header className="vt-header">
        <button type="button" className="vt-close" aria-label="Close" onClick={close}>
          <img src={closeIcon} alt="" />
        </button>
        <h1>Spotial AI</h1>
        <button type="button" className="vt-retry" aria-label="Start over" onClick={startListening}>
          <img src={retryIcon} alt="" />
        </button>
      </header>

      {(status === 'intro' || status === 'idle') && !notice && (
        <Greeting key={`greeting-${introRun}`} name={data.persona.name} intro={status === 'intro'} />
      )}

      {notice && (
        <Notice
          key={notice}
          text={notice}
          suggestions={suggestions}
          onPick={(candidate) => {
            reset();
            spotialize(
              { status: 'matched', cardId: candidate.id, keywords: [], query_en: candidate.en },
              LONG_QUERIES[candidate.id]?.text,
            );
          }}
        />
      )}

      <div className="vt-body">
        {matched ? (
          <QueryText
            key={`query-${round}`}
            text={matched.query_en}
            spans={querySpans(matched.cardId, matched.query_en)}
            chips={chips}
            settled={settled}
          />
        ) : (
          spoken && <SpokenText key={`spoken-${round}`} text={spoken} leaving={leaving} />
        )}
      </div>

      {label && (
        <p className="vt-label" key={label} role="status">
          <img src={labelIcon} alt="" />
          <RiseText text={label} />
        </p>
      )}

      {/* key가 바뀌면 로고가 가운데에서 다시 나타난다. */}
      <Controls
        key={`controls-${introRun}`}
        layout={layout}
        hidden={status === 'spotializing'}
        listening={status === 'listening'}
        pace={status === 'intro' ? INTRO.pace : 1}
        inputRef={input}
        draft={draft}
        onDraft={setDraft}
        onSubmit={submitDraft}
        onPause={reset}
        onMic={status === 'listening' ? stopListening : startListening}
      />
    </div>
  );
}
