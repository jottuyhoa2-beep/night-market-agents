// The read the guide shares with other agent sites: the market and its stalls, which the
// public page shows. A visitor's crawl stays on the page and is never shared.
import { MARKET, stallFacts } from "../market-data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_market_state",
    description: "Read the market (name, hours, walking order, tips) and every stall (number, names, category, highlights, price range, vegetarian note, hours, whether it has its own assistant, its agent network and page links). Changes nothing.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => ({ market: JSON.parse(JSON.stringify(MARKET)), stalls: stallFacts(), crawl: null }),
  });
}
