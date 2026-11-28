import { Fragment, useState } from 'react';
import { introTiming, returnLines } from './greetingTiming';
import { RiseWords } from './Rise';

// 인사말. 처음 열 때와 X는 인트로 박자로, 일시정지로 돌아올 때는 짧은 박자로 올라온다.
export function Greeting({ name, intro }: { name: string; intro: boolean }) {
  // 나타날 때의 박자를 고정한다. 인트로가 끝나며 바뀌면 글자가 다시 움직인다.
  const [fromIntro] = useState(intro);
  const lines = fromIntro ? introTiming(name).lines : returnLines(name);
  const label = lines.map((line) => line.map((word) => word.map((part) => part.text).join('')).join(' ')).join(' ');

  return (
    <p className="vt-greeting">
      <span aria-hidden="true">
        {lines.map((line, row) => (
          <Fragment key={row}>
            {row > 0 && <br />}
            <RiseWords words={line} />
          </Fragment>
        ))}
      </span>
      <span className="vt-sr-only">{label}</span>
    </p>
  );
}
