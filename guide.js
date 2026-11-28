// Lantern Lane's guide page: the stall map, the stall cards and the visitor's food
// crawl. The page's own buttons and the assistant (site-actions.js) call the same
// methods on Guide.page, so both follow one set of rules.
import { MARKET, STALLS, stallFacts } from "./market-data.js";

export class Guide {
  /** The page object, set once below. */
  static page = null;

  constructor() {
    this.stops = new Map(); // stallId -> {note, orderZh, orderPinyin, estimateNTD}
    this.version = 0;
  }

  /**
   * The time in Taipei, since the market runs on Taiwan time wherever the visitor is.
   *
   * @return {object} Date, weekday and time.
   */
  static taipeiNow() {
    const now = new Date();
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Taipei", weekday: "long", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(now).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday, time: `${parts.hour}:${parts.minute}`, timeZone: "Asia/Taipei" };
  }

  /**
   * Everything the assistant may read: the market, the stalls and this visitor's crawl.
   *
   * @return {object} Plain JSON.
   */
  getState() {
    return {
      now: Guide.taipeiNow(),
      market: JSON.parse(JSON.stringify(MARKET)),
      stalls: stallFacts(),
      crawl: this.crawlState(),
    };
  }

  /** @return {object} The crawl in walking order, with its version and total. */
  crawlState() {
    const stops = STALLS.filter((s) => this.stops.has(s.id)).map((s) => ({ stallId: s.id, number: s.number, name: s.name, ...this.stops.get(s.id) }));
    const known = stops.filter((s) => Number.isInteger(s.estimateNTD));
    return {
      version: this.version,
      stops,
      estimatedTotalNTD: known.reduce((sum, s) => sum + s.estimateNTD, 0),
      stopsWithoutEstimate: stops.length - known.length,
    };
  }

  /**
   * Add a stall to the crawl, or update its stop.
   *
   * @param {object} args stallId, and optional note, orderZh, orderPinyin, estimateNTD.
   * @return {object} The crawl, or {ok: false, reason}.
   */
  addStop(args) {
    const stall = STALLS.find((s) => s.id === args.stallId);
    if (!stall) {
      return { ok: false, reason: `There is no stall "${args.stallId}" at ${MARKET.name}.` };
    }
    if (args.orderZh && !/[一-鿿]/.test(args.orderZh)) {
      return { ok: false, reason: "orderZh must be the Chinese order line from the stall's assistant." };
    }
    if (args.estimateNTD !== undefined && (!Number.isInteger(args.estimateNTD) || args.estimateNTD < 0 || args.estimateNTD > 5000)) {
      return { ok: false, reason: "estimateNTD must be a whole number of NT dollars from the stall's prices." };
    }
    this.stops.set(stall.id, {
      note: String(args.note || "").slice(0, 140),
      orderZh: args.orderZh || "",
      orderPinyin: args.orderPinyin || "",
      estimateNTD: args.estimateNTD,
    });
    this.version += 1;
    this.renderCrawl();
    return { ok: true, crawl: this.crawlState() };
  }

  /**
   * Remove a stall from the crawl.
   *
   * @param {string} stallId The stall.
   * @return {object} The crawl, or {ok: false, reason}.
   */
  removeStop(stallId) {
    if (!this.stops.has(stallId)) {
      return { ok: false, reason: "That stall is not in the crawl." };
    }
    this.stops.delete(stallId);
    this.version += 1;
    this.renderCrawl();
    return { ok: true, crawl: this.crawlState() };
  }

  /** Draw the map, the stall cards and the crawl. */
  render() {
    const map = document.querySelector("#market-map");
    const cards = document.querySelector("#stall-cards");
    for (const s of stallFacts()) {
      const spot = document.createElement("a");
      spot.className = `map-stall${s.hasAssistant ? " agentic" : ""}`;
      spot.href = `#stall-${s.id}`;
      spot.innerHTML = `<span class="num"></span><span class="zh" lang="zh-Hant-TW"></span>`;
      spot.querySelector(".num").textContent = s.number;
      spot.querySelector(".zh").textContent = s.nameZh;
      spot.title = s.name;
      map.append(spot);

      const card = document.createElement("article");
      card.className = `stall-card${s.hasAssistant ? " agentic" : ""}`;
      card.id = `stall-${s.id}`;
      const badge = s.hasAssistant ? '<span class="badge on">Agentic stall</span>' : '<span class="badge">No assistant yet</span>';
      card.innerHTML = `<p class="stall-num">Stall <b></b> · <span class="cat"></span></p>${badge}<h3></h3><p class="zh" lang="zh-Hant-TW"></p><p class="hl"></p><dl><dt>Price</dt><dd class="pr"></dd><dt>Vegetarian</dt><dd class="veg"></dd><dt>Hours</dt><dd class="hrs"></dd></dl><div class="card-actions"></div>`;
      card.querySelector("b").textContent = s.number;
      card.querySelector(".cat").textContent = s.category;
      card.querySelector("h3").textContent = s.name;
      card.querySelector(".zh").textContent = `${s.nameZh} · ${STALLS.find((x) => x.id === s.id).pinyin}`;
      card.querySelector(".hl").textContent = s.highlights;
      card.querySelector(".pr").textContent = s.priceRange;
      card.querySelector(".veg").textContent = s.vegetarian;
      card.querySelector(".hrs").textContent = s.hours;
      const actions = card.querySelector(".card-actions");
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = "Add to my crawl";
      add.addEventListener("click", () => this.addStop({ stallId: s.id }));
      actions.append(add);
      if (s.page) {
        const link = document.createElement("a");
        link.href = s.page;
        link.textContent = "Open stall page";
        link.className = "stall-link";
        actions.append(link);
      }
      cards.append(card);
    }
    document.querySelector("#taipei-time").textContent = `${Guide.taipeiNow().weekday} ${Guide.taipeiNow().time} in Taipei`;
    this.renderCrawl();
  }

  /** Draw the crawl list. */
  renderCrawl() {
    if (typeof document === "undefined") {
      return;
    }
    const list = document.querySelector("#crawl-stops");
    const state = this.crawlState();
    list.replaceChildren();
    for (const stop of state.stops) {
      const li = document.createElement("li");
      li.innerHTML = `<div class="stop-head"><b></b><button type="button" class="remove" aria-label="Remove">✕</button></div><p class="note"></p><p class="order-zh" lang="zh-Hant-TW"></p><p class="order-py"></p>`;
      li.querySelector("b").textContent = `${stop.number}. ${stop.name}${Number.isInteger(stop.estimateNTD) ? ` · about NT$${stop.estimateNTD}` : ""}`;
      li.querySelector(".note").textContent = stop.note;
      li.querySelector(".order-zh").textContent = stop.orderZh;
      li.querySelector(".order-py").textContent = stop.orderPinyin;
      li.querySelector(".remove").addEventListener("click", () => this.removeStop(stop.stallId));
      list.append(li);
    }
    document.querySelector("#crawl-empty").hidden = state.stops.length > 0;
    document.querySelector("#crawl-total").textContent = state.stops.length
      ? `${state.stops.length} stop${state.stops.length > 1 ? "s" : ""} · ${state.stopsWithoutEstimate === state.stops.length ? "no prices yet: ask the guide" : `about NT$${state.estimatedTotalNTD}${state.stopsWithoutEstimate ? ` + ${state.stopsWithoutEstimate} without a price` : ""}`}`
      : "";
  }
}

Guide.page = new Guide();
if (typeof document !== "undefined") {
  Guide.page.render();
}
