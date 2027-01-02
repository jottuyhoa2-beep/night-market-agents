// What each thing is, in a few plain words: used by the toolbar, the info panel and the map guide.
export const GUIDE = {
  mangrove: { where: 'Brown mud near the waterline', gives: '+1 a season and breaks 40% of each wave once grown', good: 'Traps silt, so the ground rises. Spreads by itself.', care: 'Seedlings wash away in strong surf.' },
  oyster: { where: 'Shallow sea', gives: '+4 a season from its second season', good: 'Breaks a third of each wave. Mud settles behind it.', care: 'Does nothing in deep water.' },
  rice: { where: 'Dry land, well above the tide', gives: '+7 in the monsoon, +5 in the dry season', good: 'Steady money with no side effects.', care: 'Salt or flood water stops it for 2 to 3 seasons.' },
  mixed: { where: 'Dry land, can be lower than rice', gives: '+5 every season', good: 'Salt and floods do not stop it.', care: 'Earns a little less than rice.' },
  pond: { where: 'Low, flat land', gives: '+32 at first, a little less each season', good: 'The fastest money.', care: 'Sinks the whole delta. Falls sick when crowded.' },
  dike: { where: 'Any land or very shallow water', gives: 'Costs 3 a season', good: 'Stops every wave lower than its top.', care: 'Blocks silt. Cracks when a storm goes over it.' },
  sluice: { where: 'Across the river', gives: 'Costs 2 a season', good: 'Keeps salt out of the fields upstream.', care: 'Halves the silt the river brings.' },
  hall: { where: 'High, safe ground', gives: '+2 hope every season', good: 'Worth 25 points at the end.', care: 'Lost if deep water reaches it.' },
  restore: { where: 'A pond, dike, field or sluice gate', gives: 'Clears the ground', good: 'Makes room for mangroves.', care: 'No money back.' },
};

// signature colour of each kind, shared by map pins, toolbar and guide
export const COLOUR = { house: '#e0935a', mangrove: '#3f9a3e', oyster: '#9d86c9', rice: '#d9a514', mixed: '#f0764a', pond: '#1fa3ab', dike: '#8b9097', sluice: '#2b7fd8', hall: '#d63a22', restore: '#a07a4c' };

// every look a thing can have on the map. test: does this cell match?
export const LOOKS = [
  { id: 'house', kind: 'house', name: 'Home', test: (c) => c.k === 'house' && !c.dmg },
  { id: 'house-hit', kind: 'house', name: 'Flooded home', bad: true, test: (c) => c.k === 'house' && c.dmg > 0 },
  { id: 'seedling', kind: 'mangrove', name: 'Seedlings', test: (c) => c.k === 'mangrove' && c.s === 0 },
  { id: 'young', kind: 'mangrove', name: 'Young mangroves', test: (c) => c.k === 'mangrove' && (c.s === 1 || c.s === 2) },
  { id: 'forest', kind: 'mangrove', name: 'Grown forest', test: (c) => c.k === 'mangrove' && c.s >= 3 },
  { id: 'oyster', kind: 'oyster', name: 'Oyster reef', test: (c) => c.k === 'oyster' },
  { id: 'rice', kind: 'rice', name: 'Rice field', test: (c) => c.k === 'rice' && !c.salt },
  { id: 'rice-salt', kind: 'rice', name: 'Salted rice', bad: true, test: (c) => c.k === 'rice' && c.salt > 0 },
  { id: 'mixed', kind: 'mixed', name: 'Rice and shrimp', test: (c) => c.k === 'mixed' },
  { id: 'pond', kind: 'pond', name: 'Shrimp pond', test: (c) => c.k === 'pond' && !c.sick },
  { id: 'pond-sick', kind: 'pond', name: 'Sick pond', bad: true, test: (c) => c.k === 'pond' && c.sick > 0 },
  { id: 'dike', kind: 'dike', name: 'Concrete dike', test: (c) => c.k === 'dike' },
  { id: 'sluice', kind: 'sluice', name: 'Sluice gate', test: (c) => c.k === 'sluice' },
  { id: 'hall', kind: 'hall', name: 'Community house', test: (c) => c.k === 'hall' },
];
export const lookOf = (c) => LOOKS.find((l) => l.test(c)) || null;
