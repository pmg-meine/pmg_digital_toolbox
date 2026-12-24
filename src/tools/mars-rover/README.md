# Mars-Rover programmieren — world preview

Open `/#/werkzeuge/mars-rover` below the app base. Run `npm ci`, then
`npm run dev`. Use `npm test -- src/tools/mars-rover` for synthetic model,
drawing and interaction tests. Run `npm run check`, `npm test` and
`npm run build` for the whole toolbox.

## Scope and controls

This milestone exercises the world manually. Select a palette tool and tap
a cell, or tab to the grid and use arrow keys and Enter. Placing the rover
on itself turns it clockwise. Different actor kinds can share a cell.
Remove deletes the last placed non-rover object there. Editor hills have
45° slope and new rocks have 12% water. The coordinate list also identifies
objects hidden behind the rover.

- `layout.ts` edits the synthetic starting snapshot. The first command locks
  editing. Reset discards live changes and returns to this edited layout.
- `world.ts` implements the independent 16 × 12 model. The reserved top row,
  cardinal directions, hill threshold and object operations are based on
  earlier inspection of the supplied template.
- `renderer.ts` draws original geometric placeholders at 800 × 600 logical
  pixels. CSS scales the canvas. No scenario images or source are included.
- `MarsRover.tsx` presents snapshots and schedules one forward step at a time.
  Pause cancels the next step. Resuming waits a full interval at the selected
  speed. An obstacle or boundary stops driving. Messages expire after 2.5 s.
  Reset and unmount cancel timers. These timings are preview choices.

## Limits

No Java editor, compilation, act cycles or Greenfoot continuations yet.
The vendored GPL-3.0 Online-IDE compiler is not connected to this preview.
Verify native inheritance, cancellation, resumable calls, library restrictions
and license notices before integration. No private fixtures, scenario assets,
new network requests or persistent storage are used.

Tests establish model behavior only. Desktop Greenfoot traces, private missions
and physical iPad testing remain outstanding. Exact intersections, overlapping
actor selection and layering, arbitrary rotations, intermediate rock analysis
frames and desktop pause/message timing are unverified. Touch cells scale with
the world and can be smaller than 44 CSS pixels on narrow screens.
