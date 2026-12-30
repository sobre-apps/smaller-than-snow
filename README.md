# Smaller Than Snow

An engine that runs on a bowl of snow has stopped. Shrink to eight millimetres, walk through it and start it again with your own hands.

**Walk in: https://sobre-apps.github.io/smaller-than-snow/**

It runs in a browser, on a phone, and in a headset (WebXR). A visit takes about five minutes.

The machine is a Stirling engine for small temperature differences. A warm room heats its top, a bowl of snow cools its bottom, and the difference turns a snowflake. It can only run when four things are right, and each one is a repair to do:

1. **Copper streets.** The fins cannot take heat under frost. Rub it off.
2. **The wind.** Ice jams the disc that moves the air. Break it, piece by piece.
3. **The ice hall.** The cold plate has lost its snow. Throw snowballs at the warm spots.
4. **The lake.** The drains have frozen shut. Steer an ice floe and knock the plugs out.

Then **the wheel**: an engine like this never starts by itself, so push the snowflake until it catches. At the end you grow back to your own size and see it run on the table.

After that, every place is open. Make the room colder and the wheel slows down, then stops.

Drag to look. Tap the floor, or use W A S D or the arrows, to walk. Tap things to touch them; space does the same in the middle of the view. In a headset, point and pull the trigger.

## How it is made

- `src/shapes.js` and `src/engine.js` build every part from dimensions. There are no model files and no image files.
- `src/jobs.js` is what a visitor can do: frost that is rubbed off, ice that breaks, snowballs, plugs, the draught to the next place.
- `src/sfx.js` makes every sound. No recordings, no music.
- `src/air.js` moves the air. The streaks follow the flow that a moving disc makes in a closed chamber (incompressible flow).
- `src/water.js` is the lake, the drops and their rings.
- `src/room.js` is the table, the window, the snow and the ice.
- `src/vr.js` is what you point at in a headset.

`npm install`, then `npm run build`. The site is the `docs` folder. `node tools/play.mjs` plays the whole visit with a mouse and checks each step; `node tools/playvr.mjs` does the repairs in a simulated headset.

## What is real and what is not

The engine was first drawn in KCL in Zoo Design Studio, as a printable machine. Its temperatures, its power and its five hours on one bowl come from heat calculations. It has never been built.

Three things were changed for the visit. The gap round the moving disc is 5 mm instead of 3, so that a person of 8 mm can stand in it. A hall was dug in the snow under the cold plate. And time runs faster: a bowl lasts nine minutes here.

The headset mode was tested in a simulator, not yet in a real headset.

Made by Sobre Apps with Claude, Anthropic's AI assistant, which wrote the code and the geometry. Font: Instrument Sans (SIL Open Font License).
