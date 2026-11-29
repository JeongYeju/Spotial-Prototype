// 칩 위의 입자 질감. 작은 밝은 회색 무늬를 한 번만 만들어 배경으로 반복하고 곱해서, 칩 색이 살짝 가라앉으며 알갱이가 보이게 한다.
const DARKEST = 205; // 255에 가까울수록 옅다.
export function noiseImage(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) return 'none';
  const image = context.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data.fill(DARKEST + Math.random() * (255 - DARKEST), i, i + 3);
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL()})`;
}
