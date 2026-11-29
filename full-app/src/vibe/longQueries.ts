// 예시 질문을 눌렀을 때 화면에 올라오는 긴 문장과 칩이 되는 구간. 칩으로 뽑아 내는 기능을 보여 주려는 것이다.
// olivia.json에 저장돼 있는 사실만으로 쓴다. 괄호 안은 근거가 되는 저장이다.
export const LONG_QUERIES: Record<string, { text: string; chips: string[] }> = {
  // sv_001·002, sv_005, sv_006·009, sv_008
  gq_01: {
    text: "I'm getting hungry just thinking about it. Can you list every Sydney restaurant I've saved? There was Jordan's pizza place on Crown Street, some late-night dumplings and gelato at The Rocks.",
    chips: ['Sydney restaurant', "Jordan's pizza", 'Crown Street', 'late-night dumplings', 'gelato'],
  },
  // sv_021·024, sv_022, sv_007
  gq_02: {
    text: "We're going to Bondi tomorrow. What did I save for it? I remember a coastal walk that Mia said to do early, an ocean pool, and a breakfast spot one street back from the beach.",
    chips: ['Bondi', 'tomorrow', 'coastal walk', 'ocean pool', 'breakfast spot'],
  },
  // sv_012
  gq_03: {
    text: 'Where was that seaside park in the video I saved last week? People were walking along the water, and it said to follow the sea wall until the Opera House lines up with the Bridge.',
    chips: ['seaside park', 'video', 'last week', 'sea wall', 'Opera House'],
  },
  // sv_013
  gq_04: {
    text: "Can you compare today's photos with the framing I saved? The tip was to keep the Opera House in front of the Bridge, crouch low and shoot at golden hour.",
    chips: ["today's photos", 'framing', 'Opera House', 'crouch low', 'golden hour'],
  },
  // sv_001, sv_006
  gq_05: {
    text: 'Show me everything Jordan recommended. There was a pizza place on Crown Street where I have to get the burrata one, and a coffee spot right around the corner.',
    chips: ['Jordan', 'pizza place', 'Crown Street', 'burrata', 'coffee spot'],
  },
  // sv_010, sv_015, sv_019, sv_020
  gq_06: {
    text: 'Line up the photo spots for the rest of my trip. I saved Circular Quay at dawn, Barangaroo Reserve for sunset, the ferry to Manly and the laneways of The Rocks.',
    chips: ['photo spots', 'Circular Quay', 'sunset', 'ferry to Manly', 'laneways'],
  },
  // sv_033·034·035 (모두 주문 전)
  gq_07: {
    text: "Is there anything I need to buy before the beach tomorrow? I saved a sunscreen, a quick-dry towel and a straw hat, but I don't think I've ordered any of them.",
    chips: ['buy', 'beach', 'tomorrow', 'sunscreen', 'straw hat'],
  },
  // sv_028 (여권, ETA, 어댑터는 완료)
  gq_08: {
    text: "What's still unchecked on my trip list? I know my passport, the ETA and the plug adapter are done, but I'm not sure what's left before tomorrow.",
    chips: ['unchecked', 'trip list', 'passport', 'plug adapter', 'tomorrow'],
  },
};
