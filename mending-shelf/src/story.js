// All text lives here in English and Vietnamese. t = [en, vi].
// A memory is read slot by slot, so every combination of parts makes a full sentence.
// part: id, set (the true memory it belongs to), slot, paint, say (clause), marks [{kind,label?,text}], odd (what Mrs. Lin says when this part does not belong)
const M = (kind, en, vi, label) => ({ kind, text: [en, vi], label });

export const UI = {
  start: ['Open the shop', 'Mở cửa tiệm'],
  sub: ['Pieces with the same mark belong together.', 'Các mảnh có cùng dấu là của một món.'],
  goal: [(n) => `Find ${n} pieces with the same mark`, (n) => `Tìm ${n} mảnh có cùng dấu`],
  fit: ['Fit it', 'Lắp vào'], off: ['Take it off', 'Tháo ra'], back: ['Put it down', 'Đặt xuống'], keep: ['Keep it on', 'Để nguyên'],
  ring: ['Show Mrs. Lin', 'Đưa bà Lin xem'], note: ['How to play', 'Cách chơi'], close: ['OK', 'Hiểu rồi'],
  play: ['Play again', 'Chơi lại'], hint: ['Show me', 'Chỉ giúp mình'], mended: ['mended', 'đã sửa'],
  wrong: ['The marks don’t match. That piece came off.', 'Dấu không khớp. Mảnh đó rơi ra rồi.'],
  // what the arrow says
  gTake: ['Tap this piece', 'Chạm vào mảnh này'], gTurn: ['Drag sideways to turn it and find the mark', 'Kéo ngang để xoay, tìm cái dấu'],
  gFit: ['Found it! Now fit it', 'Thấy dấu rồi! Lắp vào'], gSame: ['Same mark! Fit it', 'Cùng dấu! Lắp vào'], gDiff: ['Different mark. Put it down', 'Khác dấu. Đặt xuống'],
  gOff: ['This mark is different. Tap to take it off', 'Dấu này khác. Chạm để tháo ra'], gRing: ['All the same mark! Show her', 'Cùng dấu hết rồi! Đưa bà xem'],
  sameOk: ['Same mark: one object', 'Cùng dấu: một món'], diffNo: ['Different marks: no', 'Khác dấu: không phải'],
};
export const MARK = { tea: ['Tea', 'Trà'], ginger: ['Ginger', 'Gừng'], flour: ['Flour', 'Bột mì'], chalk: ['Chalk', 'Phấn'], rust: ['Rust', 'Gỉ sét'], salt: ['Salt', 'Muối'], ash: ['Ash', 'Tro'], wire: ['Wire', 'Dây đồng'], rope: ['String', 'Dây câu'], scrap: ['Red paper', 'Giấy đỏ'], mud: ['Mud', 'Bùn'], boat: ['Boat', 'Thuyền'], cat: ['Cat', 'Mèo'], patch: ['Patch', 'Miếng vá'], text: ['Words', 'Chữ'], fur: ['Fur', 'Lông'], tag: ['Tag', 'Nhãn'] };

export const CHAPTERS = [
  {
    id: 'flasks', title: ['Two flasks', 'Hai bình thủy'], slots: ['body', 'top'],
    slotNames: [['flask', 'thân bình'], ['lid', 'nắp']],
    note: ['Mrs. Lin mixed up the lids of her two flasks. A lid and a flask with the <b>same mark</b> belong together.', 'Bà Lin đậy lẫn nắp của hai cái bình. Nắp và bình có <b>cùng một dấu</b> là một đôi.'],
    parts: [
      { id: 'fa', set: 0, slot: 'body', paint: '#b8423a', say: ['On the first night train south,', 'Trên chuyến tàu đêm đầu tiên vào nam,'],
        marks: [M('tea', 'A brown ring of oolong tea.', 'Một vòng nâu của trà ô long.')] },
      { id: 'fb', set: 1, slot: 'body', paint: '#5f9c8f', say: ['In the hospital corridor, the winter Mei was born,', 'Ở hành lang bệnh viện, mùa đông Mei chào đời,'],
        marks: [M('ginger', 'Yellow threads of ginger.', 'Sợi gừng vàng.')] },
      { id: 'la', set: 0, slot: 'top', paint: '#5f9c8f', say: ['A-Hong poured me tea and asked me to marry him.', 'anh A-Hong rót trà cho tôi rồi hỏi cưới.'],
        marks: [M('tea', 'The same brown ring of tea.', 'Cũng vòng trà nâu đó.')],
        odd: ['“He asked me over tea. This flask smells of soup, dear.”', '“Ông ấy hỏi cưới tôi bên chén trà. Cái bình này có mùi canh, con ạ.”'] },
      { id: 'lb', set: 1, slot: 'top', paint: '#b8423a', say: ['I drank ginger soup and finally cried.', 'tôi uống canh gừng rồi òa khóc.'],
        marks: [M('ginger', 'Ginger threads under the lid.', 'Sợi gừng dưới nắp.')],
        odd: ['“Ginger soup, on a train? No. I had the soup when I could not sleep for worry.”', '“Canh gừng trên tàu à? Không. Tôi uống canh vào đêm lo đến mất ngủ cơ.”'] },
    ],
  },
  {
    id: 'clocks', title: ['Three alarm clocks', 'Ba chiếc đồng hồ báo thức'], slots: ['base', 'body', 'top'],
    slotNames: [['foot', 'chân đế'], ['clock', 'mặt đồng hồ'], ['bell', 'chuông']],
    note: ['Now there are three pieces to each clock: foot, clock and bell. Find three pieces with the <b>same mark</b>.', 'Giờ mỗi đồng hồ có ba mảnh: chân, mặt và chuông. Hãy tìm ba mảnh có <b>cùng một dấu</b>.'],
    parts: [
      { id: 'c1', set: 0, slot: 'base', paint: '#4f7fa3', say: ['In the noodle shop, before the sun came up,', 'Trong tiệm mì, khi trời chưa sáng,'],
        marks: [M('flour', 'Wheat flour in the seam.', 'Bột mì nhét trong khe.')],
        odd: ['“There was always flour in the air there. Nothing else here smells of flour.”', '“Chỗ đó lúc nào cũng bay bột mì. Mấy mảnh kia có mùi bột đâu.”'] },
      { id: 'c2', set: 1, slot: 'base', paint: '#d9a441', say: ['In the classroom above the temple,', 'Trong lớp học phía trên ngôi đền,'],
        marks: [M('chalk', 'Chalk dust in three colours.', 'Bụi phấn ba màu.')],
        odd: ['“My classroom! But these other pieces never went to school.”', '“Lớp học của tôi! Nhưng mấy mảnh kia có đi học bao giờ đâu.”'] },
      { id: 'c3', set: 2, slot: 'base', paint: '#b8423a', say: ['On the roof, the night of the typhoon,', 'Trên mái nhà, đêm bão về,'],
        marks: [M('rust', 'Rust. It stood in water.', 'Gỉ sét. Nó từng ngâm nước.')],
        odd: ['“That night everything was soaked. These other pieces are bone dry.”', '“Đêm đó cái gì cũng ướt sũng. Mấy mảnh kia khô ran.”'] },
      { id: 'd1', set: 0, slot: 'body', paint: '#d9a441', say: ['my mother and I', 'mẹ tôi và tôi'],
        marks: [M('flour', 'White flour on the back.', 'Bột mì trắng ở mặt sau.')],
        odd: ['“Mother woke me at 3:40 to work. She never had time for that.”', '“Mẹ gọi tôi dậy lúc 3 giờ 40 để làm việc. Mẹ làm gì có thì giờ cho chuyện đó.”'] },
      { id: 'd2', set: 1, slot: 'body', paint: '#b8423a', say: ['forty-one noisy children', 'bốn mươi mốt đứa trẻ ồn ào'],
        marks: [M('chalk', 'Coloured chalk, from many small hands.', 'Phấn màu, từ nhiều bàn tay nhỏ.')],
        odd: ['“Forty-one children, there? They would have eaten everything!”', '“Bốn mươi mốt đứa trẻ ở đó á? Chúng ăn sạch mất!”'] },
      { id: 'd3', set: 2, slot: 'body', paint: '#4f7fa3', say: ['my brother Wen', 'em trai Wen'],
        marks: [M('rust', 'Rust. The rain got in.', 'Gỉ sét. Nước mưa đã lọt vào.')],
        odd: ['“Wen was never there. I last saw him in the rain.”', '“Wen chưa từng ở đó. Lần cuối tôi thấy nó là trong mưa.”'] },
      { id: 'e1', set: 0, slot: 'top', paint: '#b8423a', say: ['rolled out dough for two hundred bowls.', 'cán bột cho hai trăm tô mì.'],
        marks: [M('flour', 'Dried flour on the bell.', 'Bột mì khô trên chuông.')],
        odd: ['“Dough? My hands remember dough. But not with those people, and not there.”', '“Cán bột à? Tay tôi còn nhớ. Nhưng không phải với người đó, ở chỗ đó.”'] },
      { id: 'e2', set: 1, slot: 'top', paint: '#4f7fa3', say: ['sang me a birthday song, all out of tune.', 'hát mừng sinh nhật tôi, lạc điệu hết cả.'],
        marks: [M('chalk', 'Small fingerprints in coloured chalk.', 'Dấu tay nhỏ bằng phấn màu.')],
        odd: ['“The song! It was so loud and so bad. You need a crowd for a song like that.”', '“Bài hát đó! To ơi là to, dở ơi là dở. Phải cả đám đông mới hát được thế.”'] },
      { id: 'e3', set: 2, slot: 'top', paint: '#d9a441', say: ['tied the water tank down with a clothesline.', 'lấy dây phơi buộc chặt bồn nước.'],
        marks: [M('rust', 'Rust in the shape of raindrops.', 'Gỉ sét hình giọt mưa.')],
        odd: ['“Only one person was foolish enough to do that, in that wind.”', '“Chỉ có một người đủ liều để làm vậy giữa cơn gió đó.”'] },
    ],
  },
  {
    id: 'lanterns', title: ['Three lanterns', 'Ba chiếc đèn lồng'], slots: ['base', 'body', 'top'],
    slotNames: [['stand', 'chân đèn'], ['shade', 'chao đèn'], ['hook', 'móc treo']],
    note: ['These pieces have <b>two marks</b> each. Only one of the two is shared by all three pieces.', 'Mỗi mảnh ở đây có <b>hai dấu</b>. Chỉ một trong hai dấu có ở cả ba mảnh.'],
    parts: [
      { id: 'g1', set: 0, slot: 'base', paint: '#5f9c8f', say: ['On the old harbour wall,', 'Trên bờ kè cảng cũ,'],
        marks: [M('salt', 'Salt crystals in the wood.', 'Hạt muối trong thớ gỗ.'), M('rope', 'Mended with fishing line.', 'Được buộc lại bằng dây câu.')],
        odd: ['“The harbour always left salt on things. I don’t taste it on the rest.”', '“Đồ ở cảng lúc nào cũng dính muối. Mấy mảnh kia đâu có.”'] },
      { id: 'g2', set: 1, slot: 'base', paint: '#b8423a', say: ['At the temple gate, on New Year’s Eve,', 'Trước cổng đền, đêm giao thừa,'],
        marks: [M('ash', 'Incense ash in the corners.', 'Tro nhang trong góc.'), M('scrap', 'A scrap of red New Year paper.', 'Mẩu giấy đỏ ngày Tết.')],
        odd: ['“New Year smells of incense. Only this piece does.”', '“Tết phải có mùi nhang. Chỉ mảnh này có thôi.”'] },
      { id: 'g3', set: 2, slot: 'base', paint: '#d9a441', say: ['In this very lane, in the rain,', 'Ngay trong con hẻm này, dưới mưa,'],
        marks: [M('wire', 'Copper wire, twisted three times. Just like the wire on your own bench.', 'Dây đồng xoắn ba vòng. Giống hệt dây trên bàn của bạn.'), M('mud', 'Mud from an unpaved street.', 'Bùn của con đường chưa lát.')],
        odd: ['“It was here, outside your door. Look for your own shop’s work.”', '“Là ở đây, ngay trước cửa tiệm. Hãy tìm dấu tay nghề của chính tiệm này.”'] },
      { id: 'h1', set: 0, slot: 'body', paint: '#d9a441', say: ['my A-Hong', 'anh A-Hong của tôi'],
        marks: [M('boat', 'A little boat, painted by hand.', 'Một con thuyền nhỏ vẽ tay.'), M('salt', 'A white tide line of dried seawater.', 'Vệt trắng của nước biển đã khô.')],
        odd: ['“A-Hong was at sea that year. He was never there.”', '“Năm đó A-Hong đang đi biển. Ông ấy không có ở đó.”'] },
      { id: 'h2', set: 1, slot: 'body', paint: '#5f9c8f', say: ['little Mei, five years old,', 'bé Mei năm tuổi'],
        marks: [M('cat', 'A cat in crayon, at the height of a child.', 'Con mèo vẽ bằng sáp màu, ngang tầm một đứa trẻ.'), M('ash', 'Ash from an incense stick.', 'Tro của que nhang.')],
        odd: ['“Mei was five. I would never have let her go there.”', '“Mei mới năm tuổi. Tôi đâu có cho con đến đó.”'] },
      { id: 'h3', set: 2, slot: 'body', paint: '#b8423a', say: ['the man who fixed things', 'người thợ sửa đồ'],
        marks: [M('patch', 'A paper patch, glued with great care.', 'Miếng giấy vá, dán rất cẩn thận.'), M('wire', 'The seam is closed with copper wire, twisted three times.', 'Đường nối buộc bằng dây đồng, xoắn ba vòng.')],
        odd: ['“He hardly ever left his bench, that man. Like you.”', '“Ông ấy hầu như chẳng rời bàn làm việc. Giống con vậy.”'] },
      { id: 'i1', set: 0, slot: 'top', paint: '#b8423a', say: ['promised to come home by spring.', 'hứa mùa xuân sẽ về.'],
        marks: [M('text', 'Scratched inside: “Home by spring”.', 'Khắc bên trong: “Xuân này anh về”.', 'HOME BY SPRING'), M('salt', 'Green with sea salt.', 'Xanh rêu vì muối biển.')],
        odd: ['“That promise was made where you can hear the boats.”', '“Lời hứa đó nói ở nơi nghe được tiếng thuyền.”'] },
      { id: 'i2', set: 1, slot: 'top', paint: '#d9a441', say: ['ran off, and came back holding a kitten.', 'chạy mất, rồi ôm một chú mèo con quay lại.'],
        marks: [M('fur', 'White fur, caught in the joint.', 'Lông trắng mắc trong khớp nối.'), M('ash', 'Grey ash. It smells like a temple.', 'Tro xám, có mùi đền chùa.')],
        odd: ['“A kitten! Now who in my life would do a thing like that?”', '“Mèo con! Trong đời tôi ai lại làm chuyện như thế nhỉ?”'] },
      { id: 'i3', set: 2, slot: 'top', paint: '#5f9c8f', say: ['mended my lantern and would not take a coin.', 'sửa đèn cho tôi mà không lấy một xu.'],
        marks: [M('tag', 'An old repair tag: “No charge”.', 'Nhãn sửa đồ cũ: “Không lấy tiền”.', 'NO CHARGE'), M('wire', 'Copper wire, twisted three times.', 'Dây đồng xoắn ba vòng.')],
        odd: ['“Who mends a thing for nothing? Somebody with a shop, I think.”', '“Ai lại sửa không công? Chắc là người có tiệm.”'] },
    ],
  },
];

export const REACT = {
  flasks: [['“Seat fourteen. My hands shook so much I spilled it.”', '“Ghế mười bốn. Tay tôi run đến đổ cả trà.”'], ['“She was so small. And so loud.”', '“Con bé nhỏ xíu. Mà khóc to lắm.”']],
  clocks: [['“My fingers still wake up at 3:40.”', '“Mấy ngón tay tôi vẫn thức dậy lúc 3 giờ 40.”'], ['“Forty-one. I can still say all their names. Isn’t that strange?”', '“Bốn mươi mốt đứa. Tôi vẫn nhớ hết tên. Lạ không?”'], ['“Wen. Oh, Wen. You were laughing the whole time.”', '“Wen. Ôi, Wen. Suốt lúc đó em cứ cười.”']],
  lanterns: [['“He did come home. Not every spring. But that one.”', '“Ông ấy có về. Không phải xuân nào cũng về. Nhưng xuân đó thì có.”'], ['“We called it Tuesday. I don’t know why.”', '“Nhà tôi gọi nó là Thứ Ba. Chẳng nhớ vì sao.”'], ['“He had your way of holding a thing. As if it could hear you.”', '“Ông ấy cầm đồ vật giống con. Như thể nó nghe được vậy.”']],
};

export const FINALE = {
  title: ['One more lantern', 'Một chiếc đèn nữa'],
  intro: ['There is one lantern left. It has no marks at all. It is new. Mei bought it this morning. What should it remember?', 'Còn một chiếc đèn. Nó không có vết nào cả. Nó mới tinh, Mei vừa mua sáng nay. Nó nên nhớ điều gì?'],
  lead: ['By the window, any evening now, someone who loves me', 'Bên cửa sổ, một tối nào đó, người thương tôi'],
  choices: [
    ['sits down and listens.', 'ngồi xuống và lắng nghe.'],
    ['tells me my own stories.', 'kể lại cho tôi những chuyện của tôi.'],
    ['says nothing, and stays.', 'không nói gì, chỉ ở lại.'],
  ],
  end: ['No mark can tell you if this one is true. It hasn’t happened yet.', 'Không vết nào cho biết chuyện này có thật hay không. Nó chưa xảy ra.'],
};
export const INTRO = ['Mrs. Lin is losing her memory. She has brought you a box of broken things, all mixed together.', 'Bà Lin đang mất dần trí nhớ. Bà mang đến tiệm một hộp đồ hỏng, mảnh nào cũng lẫn lộn.'];

export const partsIn = (ch, slot) => ch.parts.filter((p) => p.slot === slot);
export const isTrue = (parts) => parts.every((p) => p.set === parts[0].set);
// Which piece should Mrs. Lin object to? The one out of step with the others; if all differ, the last one.
export function oddOne(parts) {
  const n = {}; parts.forEach((p) => (n[p.set] = (n[p.set] || 0) + 1));
  const lonely = parts.filter((p) => n[p.set] === 1 && p.odd);
  return lonely[lonely.length - 1] || null;
}
