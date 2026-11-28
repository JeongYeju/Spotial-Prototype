// 바닥의 진행형 배경 흐림(Figma 1:2642). 아래로 내려갈수록 위젯이 점점 흐려진다.
// CSS에는 진행형 흐림이 없어, 세기와 시작 높이가 다른 네 겹으로 만든다. 색은 입히지 않는다.
export function BottomBlur() {
  return (
    <div className="sf-blur" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
