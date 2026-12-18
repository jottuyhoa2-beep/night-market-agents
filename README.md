# Lantern Lane: an agentic night market

**Live:** https://jottuyhoa2-beep.github.io/night-market-agents/

Taiwan's night markets are full of great food and menus written only in Chinese. Lantern Lane shows how the
[Open Agentic Web](https://github.com/cognizant-ai-labs/agentic-web) can fix that with nothing but static files:
**every food stall publishes its own small agent website**, and a market guide on another origin talks to them,
in the visitor's language, after the visitor allows each contact.

Lantern Lane is a made-up market. The dishes are real Taiwanese street food; stalls, prices and recipes are examples.

## What it does

- **Stall sites** (their own origin, [lantern-lane-market.github.io](https://lantern-lane-market.github.io/), [source](https://github.com/lantern-lane-market/lantern-lane-market.github.io)): Ah-Ming Pepper Buns, Lin Family Stinky Tofu and Pearl Corner tea. Each has a menu page,
  an `agent-manifest.json`, a data-only `.network.json` and an action bridge that shares two reads with every site:
  - `get_stall_menu`: dishes, prices, ingredients, allergens and Taiwan's vegetarian labels (全素, 蛋奶素, 五辛素).
  - `build_order_phrase`: the exact sentence to order, in Traditional Chinese with pinyin and the total. The stall's
    **code** writes the Chinese, so a vendor never reads AI-made Chinese.
  - On its own page a stall also offers `show_order_card`, which puts the order in large type to show the vendor.
- **Guide site** (a second origin, GitHub Pages): a map, stall cards and a food-crawl planner. Its agent reads the
  market, asks the stall networks (after a consent card for each), checks hours against Taipei time, keeps a budget and
  adds stops, with the stall's Chinese order line, to the visitor's crawl.
- **Bring your own key.** The manifest's router is Otari (`https://api.otari.ai/api/v1`, model `alibaba/qwen3.8-flash`),
  the same default as the agentify-website examples. A visitor pastes an Otari, OpenAI, Anthropic, OpenRouter, Gemini or
  Groq key under ⚙ AI model settings and the runtime picks the provider from the key. The key stays in the browser, goes
  straight to that provider, and never reaches this site or the stall sites. (Until 2026-12-18 the default was the free
  keyless Pollinations endpoint; it stopped accepting requests, so it was removed.)
- **Stalls without an assistant** still appear in the guide with a summary, which shows how a market can adopt agents
  one stall at a time.

## Origins

| Site | Network URL |
| --- | --- |
| Guide | `https://jottuyhoa2-beep.github.io/night-market-agents/lantern_lane_guide` |
| Stall 1 | `https://lantern-lane-market.github.io/pepper-bun/ah_ming_pepper_buns` |
| Stall 3 | `https://lantern-lane-market.github.io/stinky-tofu/lin_family_stinky_tofu` |
| Stall 5 | `https://lantern-lane-market.github.io/pearl-corner/pearl_corner_tea` |

The stall networks are callable by any agentic website: list one of the URLs above in an agent's `tools` and its
origin in `allowed_peers`.

## Add your own stall

1. In the [stalls repository](https://github.com/lantern-lane-market/lantern-lane-market.github.io), copy `pearl-corner/` to a new folder.
2. Edit `stall-data.js`: names, dishes, prices, diet labels, allergens and order options (with Chinese and pinyin).
3. Rebuild the network: `node SKILL_DIR/scripts/build_network.mjs <network>.hocon --manifest agent-manifest.json`
   (`SKILL_DIR` is `skills/agentify-website` in the agentic-web repository).
4. Host the folder anywhere static, with CORS on the public agent files.

## Build and check

```shell
node SKILL_DIR/scripts/build_network.mjs lantern_lane_guide.hocon --manifest agent-manifest.json --check
node SKILL_DIR/scripts/serve_site.mjs . --port 8080
```

## Limits

- Static hosting only. Orders and payment happen in person at the stall.
- The free default model can be slow or busy; bring your own key for reliable answers.
- At most 4 stall calls per message, each after the visitor agrees on a card.
- Network files, including agent instructions, are public by design.

## License

Apache 2.0. The `runtime/` folders are the agentify-website copy of the nsdeploy browser runtime (Apache 2.0).
