// Lantern Lane Night Market: a made-up market for this demo. The dishes are real
// Taiwanese street food. Stalls with an agent network publish their own menus; the
// guide knows only what is on this page.
export const STALL_BASE = "https://raw.githack.com/jottuyhoa2-beep/night-market-agents/main/stalls/";

export const MARKET = {
  name: "Lantern Lane Night Market",
  nameZh: "燈籠巷夜市",
  pinyin: "Dēnglóng Xiàng Yèshì",
  demo: "A made-up market for this demo. The dishes are real Taiwanese street food; stalls, prices and recipes are examples.",
  hours: "Every evening 17:00–00:30 (stalls keep their own hours)",
  walkingOrder: "Stalls are numbered 1 to 6 from the lantern gate to the temple end. A crawl is walked in stall-number order.",
  tips: [
    "Bring cash in small notes (NT$100 and coins); many stalls take only cash. Some take EasyCard.",
    "Eat near the stall or in the seating area; walking while eating is frowned upon in crowded lanes.",
    "Trash is sorted: general waste, recycling and food scraps. Bins are by the temple.",
    "Point and show the Chinese order card from a stall's page if you do not speak Mandarin.",
  ],
};

export const STALLS = [
  {
    id: "ah_ming_pepper_buns", number: 1, name: "Ah-Ming Pepper Buns", nameZh: "阿明胡椒餅", pinyin: "Ā Míng Hújiāo Bǐng",
    category: "Baked buns", highlights: "Pepper buns baked on the wall of a clay oven, pork or vegetarian, plus soy milk",
    priceRange: "NT$30–60", vegetarian: "Vegetarian bun (contains scallion); soy milk is vegan",
    hours: "Every day 17:00–23:30", folder: "pepper-bun",
  },
  {
    id: "oyster_omelette", number: 2, name: "Harbor Oyster Omelette", nameZh: "港邊蚵仔煎", pinyin: "Gǎng Biān Ézǎi Jiān",
    category: "Pan-fried", highlights: "Oyster omelette with sweet potato starch and sweet-sour sauce",
    priceRange: "NT$80–100", vegetarian: "No", hours: "Every day 17:00–00:00", folder: null,
  },
  {
    id: "lin_family_stinky_tofu", number: 3, name: "Lin Family Stinky Tofu", nameZh: "林家臭豆腐", pinyin: "Lín Jiā Chòu Dòufu",
    category: "Tofu", highlights: "Fried stinky tofu with pickled cabbage, and a mala stinky tofu hot pot",
    priceRange: "NT$70–90", vegetarian: "Fried stinky tofu has no animal products but contains garlic",
    hours: "Tuesday to Sunday 17:30–00:00, closed Mondays", folder: "stinky-tofu",
  },
  {
    id: "grilled_squid", number: 4, name: "Big Flame Grilled Squid", nameZh: "大火烤魷魚", pinyin: "Dà Huǒ Kǎo Yóuyú",
    category: "Grill", highlights: "Whole grilled squid brushed with sweet soy glaze",
    priceRange: "NT$150–200", vegetarian: "No", hours: "Every day 18:00–00:30", folder: null,
  },
  {
    id: "pearl_corner_tea", number: 5, name: "Pearl Corner", nameZh: "珍珠角落", pinyin: "Zhēnzhū Jiǎoluò",
    category: "Drinks", highlights: "Pearl milk tea, oat milk pearl tea and winter melon tea, with sugar and ice levels",
    priceRange: "NT$35–65", vegetarian: "Oat milk tea and winter melon tea are vegan",
    hours: "Every day 16:00–00:30", folder: "pearl-corner",
  },
  {
    id: "mango_ice", number: 6, name: "Sunny Mango Shaved Ice", nameZh: "陽光芒果冰", pinyin: "Yángguāng Mángguǒ Bīng",
    category: "Dessert", highlights: "Shaved ice with fresh mango and condensed milk (summer only)",
    priceRange: "NT$120–160", vegetarian: "Contains dairy", hours: "Every day 18:00–00:00, April to October", folder: null,
  },
];

/**
 * A stall's agent network URL, or null when the stall has no assistant yet.
 *
 * @param {object} stall A stall from STALLS.
 * @return {string|null} The network URL.
 */
export function networkUrl(stall) {
  return stall.folder ? `${STALL_BASE}${stall.folder}/${stall.id}` : null;
}

/**
 * A stall's own page, or null.
 *
 * @param {object} stall A stall from STALLS.
 * @return {string|null} The page URL.
 */
export function pageUrl(stall) {
  return stall.folder ? `${STALL_BASE}${stall.folder}/index.html` : null;
}

/**
 * The public facts the guide shares about every stall.
 *
 * @return {Array<object>} One entry per stall.
 */
export function stallFacts() {
  return STALLS.map((s) => ({
    id: s.id, number: s.number, name: s.name, nameZh: s.nameZh, pinyin: s.pinyin,
    category: s.category, highlights: s.highlights, priceRange: s.priceRange,
    vegetarian: s.vegetarian, hours: s.hours,
    hasAssistant: !!s.folder,
    agentNetwork: networkUrl(s),
    page: pageUrl(s),
  }));
}
