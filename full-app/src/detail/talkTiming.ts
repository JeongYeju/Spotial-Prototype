// 화면 대화의 박자. 내 말이 입력창에서 올라와 앉은 뒤, 한 박 쉬고 Spot이 답한다.
export const SEND_MS = 520; // 내 말이 입력창 자리에서 올라오는 시간(CSS의 sf-talk-send)
export const REPLY_AT_MS = 480;
const SHORT_WORDS = 6;

// 긴 답은 같은 모양으로 단어 박자만 빠르게 한다.
export const replyStep = (reply: string) => (reply.split(/\s+/).length > SHORT_WORDS ? 70 : 150);
