# Rootwater

A 3D village simulation about the Mekong delta coast, made for OpenGame Game Jam #1 (Simulation & management track).

The sea rises, the land sinks and the monsoon storms grow taller each year. Over twelve years (24 seasons) you plant mangroves, lay oyster reefs, farm rice, dig shrimp ponds or build concrete dikes, and try to keep the village dry and hopeful. Concrete holds until it is overtopped; grown mangroves catch silt so the land rises with the sea.

## Controls

- Click a cell to use the selected tool. Number keys 1 to 9 pick a tool. Z takes back the last thing you built this season.
- The map guide (G) shows a picture and a count of everything on the map; point at a name to find it. L turns the map labels on or off.
- Space ends the season. F shows the flood risk of the coming storm.
- Right-drag or Q / E turns the camera, the wheel zooms.

## Build

```
npm install
npx vite build      # output in dist/
node scripts/balance.mjs   # simulated strategies over 30 seeds
```

Three.js, Vite, Fontsource fonts (OFL). All models, music and sound are generated in code.
