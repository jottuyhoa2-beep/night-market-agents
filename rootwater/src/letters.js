// Short notes from the people of the village, one after each season, chosen by what just happened.
const WHO = {
  sau: 'Grandma Sáu, who has lived here seventy years',
  ut: 'Út, nine years old',
  tu: 'Tư, who farms shrimp',
  hai: 'Miss Hai, the schoolteacher',
  bay: 'Uncle Bảy, fisherman',
};

const POOL = [
  { id: 'lost', when: (r) => r.housesLost > 0, who: 'sau', text: 'The water took the Năm family\'s house in the night. We pulled the children onto our roof. In the morning there was only the floor left, and the mud.' },
  { id: 'lost2', when: (r) => r.housesLost > 0, who: 'hai', text: 'Two of my pupils did not come to school today. Their family has gone to the city to work in the factories. I kept their desks.' },
  { id: 'hit', when: (r) => r.housesHit > 0, who: 'ut', text: 'The water came inside our house up to my knees. Mother put the rice on the table and we slept up high. My school book is wet.' },
  { id: 'dry', when: (r) => r.storm && r.storm.kind === 'storm' && !r.housesHit, who: 'bay', text: 'The storm came in grey and loud, and broke itself on the trees before it reached us. I have never been so glad to see a forest.' },
  { id: 'dike', when: (r) => r.events.some((e) => e.includes('dike')), who: 'tu', text: 'The concrete wall cracked like an egg. The men from the province said it would last fifty years.' },
  { id: 'salt', when: (r) => r.salted > 0, who: 'sau', text: 'The rice turned yellow from the roots up. Salt. When I was young the river was sweet all the way to the sea.' },
  { id: 'salt2', when: (r) => r.salted > 0, who: 'tu', text: 'My neighbour asked how I keep shrimp in the dry season and rice in the rains. One field, two harvests, and the salt does not hurt us.' },
  { id: 'pond', when: (r) => r.events.some((e) => e.includes('Disease')), who: 'tu', text: 'The shrimp floated up white this morning. The whole pond. I borrowed for the feed and now I have nothing to sell.' },
  { id: 'family', when: (r) => r.events.some((e) => e.includes('new family')), who: 'hai', text: 'A new family has come back from the city and built a house on stilts by the path. Their little girl has joined my class.' },
  { id: 'spread', when: (r) => r.spread >= 2, who: 'ut', text: 'I found baby mangroves growing by themselves where nobody planted them! The big trees drop seeds like little green pencils.' },
  { id: 'storks', when: (r, s) => s.mature >= 12, who: 'ut', text: 'The storks came back. Grandma says they used to fill the sky. I counted eleven on one tree.' },
  { id: 'crabs', when: (r, s) => s.mature >= 8, who: 'bay', text: 'There are crabs under the roots again, and fish in the channels. My nets are heavier than they have been in years.' },
  { id: 'visitors', when: (r, s) => s.mature >= 20, who: 'hai', text: 'Visitors came by boat to see the forest. The children sold them coconut candy and showed them the stork nests.' },
  { id: 'hall', when: (r, s) => s.halls > 0, who: 'hai', text: 'In the evenings people gather in the community house. Someone brings a guitar. Nobody talks about leaving tonight.' },
  { id: 'debt', when: (r, s) => s.money < 0, who: 'sau', text: 'We owe money to the man in town. People are quiet at the market. Quiet is how it starts, before families leave.' },
  { id: 'sea', when: (r, s) => s.sea >= 0.2, who: 'bay', text: 'The tide comes higher up the posts of the jetty every year. I have cut a mark in the wood. My grandson can reach it now without stretching.' },
  { id: 'calm', when: () => true, who: 'sau', text: 'A quiet season. The rice is green, the ducks are fat, the children are loud. I sit on the step and watch the water.' },
  { id: 'calm2', when: () => true, who: 'ut', text: 'I planted a seedling with Uncle Bảy today. He says when I am grown it will be taller than our house.' },
  { id: 'calm3', when: () => true, who: 'bay', text: 'The river brought fresh mud down after the rains. Good mud. You can feel the land growing under your feet.' },
];

// pick the most fitting note this season that we have not read yet
export function pickLetter(rep, sm, seen) {
  for (const L of POOL) if (!seen.has(L.id) && L.when(rep, sm)) { seen.add(L.id); return { who: WHO[L.who], text: L.text }; }
  return null;
}
