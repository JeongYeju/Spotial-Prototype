import './SendMark.css';

// 글이 있을 때 로고 버튼을 덮는 보내기 표시. 하단 입력 행과 바이브토크가 함께 쓴다.
// 로고 그림(img) 바로 뒤에 두고, 버튼에 data-send를 주면 나타난다.
export function SendMark() {
  return (
    <span className="send-mark" aria-hidden="true">
      <svg viewBox="0 0 46 46">
        <path d="M23 31.5V15M15.8 21.8 23 14.6l7.2 7.2" />
      </svg>
    </span>
  );
}
