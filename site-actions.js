// Registers the guide's operations with the agent runtime. Only the names in the
// manifest's "actions.agentTools" become website_<name> tools.
import { Guide } from "./guide.js";
import { STALLS } from "./market-data.js";

const STALL_IDS = STALLS.map((s) => s.id);

export function registerActions(actions) {
  actions.register({
    name: "get_market_state",
    description: "Read the market (name, hours, walking order, tips), the time in Taipei, every stall (number, names, category, highlights, price range, vegetarian note, hours, whether it has its own assistant, its agent network and page links) and the visitor's crawl with its version and estimated total. Changes nothing. Call it at the start of each turn that needs any of these.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    execute: () => Guide.page.getState(),
  });
  actions.register({
    name: "add_crawl_stop",
    description: "Add a stall to the visitor's food crawl on this page, or update its stop. The page sorts stops in walking order. Call it only when the visitor wants that stall in their plan. Copy orderZh and orderPinyin exactly from a stall assistant's answer, never write them yourself, and set estimateNTD only from prices a stall gave. Undo with remove_crawl_stop. Nothing is ordered or paid.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["stallId"],
      properties: {
        stallId: { type: "string", enum: STALL_IDS, description: "Stall id from get_market_state." },
        note: { type: "string", maxLength: 140, description: "What to get there, in the visitor's language." },
        orderZh: { type: "string", maxLength: 200, description: "The Chinese order line, copied exactly from the stall's answer." },
        orderPinyin: { type: "string", maxLength: 300, description: "Its pinyin, copied exactly." },
        estimateNTD: { type: "integer", minimum: 0, maximum: 5000, description: "Total in NT$ from the stall's own answer." },
      },
    },
    execute: (args) => Guide.page.addStop(args),
  });
  actions.register({
    name: "remove_crawl_stop",
    description: "Remove a stall from the visitor's crawl on this page. Call it only when the visitor asks.",
    effect: "write",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["stallId"],
      properties: { stallId: { type: "string", enum: STALL_IDS } },
    },
    execute: (args) => Guide.page.removeStop(args.stallId),
  });
}
