# Smaller Than Snow

Shrink to eight millimetres and walk through an engine that runs on snow.

**Walk in: https://sobre-apps.github.io/smaller-than-snow/**

It runs in a browser, on a phone, and in a headset (WebXR). The machine is a Stirling engine for small temperature differences. A warm room heats its top, a bowl of snow cools its bottom, and the difference turns a snowflake. You visit it in six places:

- **The table.** The engine as a building.
- **Copper streets.** Between the fins that take heat from the room.
- **The wind.** Inside the air chamber, while the air rushes past you.
- **The ice hall.** Under the cold plate, between the arms of the snowflake it stands on.
- **The lake.** The exhaust: meltwater.
- **The crank deck.** Beside the shaft.

Drag to look. Tap the floor, or use W A S D or the arrows, to walk. Keys 1 to 6 change place. Make the room colder and the engine stops.

## How it is made

- `src/shapes.js` and `src/engine.js` build every part from dimensions. There are no model files and no image files.
- `src/air.js` moves the air. The streaks follow the flow that a moving disc makes in a closed chamber (incompressible flow).
- `src/water.js` is the lake, the drops and their rings.
- `src/room.js` is the table, the window, the snow and the ice.
- `src/vr.js` is what you point at in a headset.

`npm install`, then `npm run build`. The site is the `docs` folder.

## What is real and what is not

The engine was first drawn in KCL in Zoo Design Studio, as a printable machine. Its temperatures, its power and its five hours on one bowl come from heat calculations. It has never been built.

Three things were changed for the visit. The gap round the moving disc is 5 mm instead of 3, so that a person of 8 mm can stand in it. A hall was dug in the snow under the cold plate. And time runs faster: a bowl lasts nine minutes here.

The headset mode was tested in a simulator, not yet in a real headset.

Made by Sobre Apps with Claude, Anthropic's AI assistant, which wrote the code and the geometry. Font: Instrument Sans (SIL Open Font License).
