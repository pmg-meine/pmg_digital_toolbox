# Mars-Rover programmieren

Open `/#/werkzeuge/mars-rover` below the toolbox base. Run `npm ci` and
`npm run dev` from the repository root. No JDK is needed by students or
by the build. Use `npm test -- src/tools/mars-rover` for focused tests,
then `npm run check`, `npm test` and `npm run build` for the whole app.
The ADT smoke suite runs with `npx vitest run src/visualizer/visualizer.test.ts`
in `vendor/abstract-datatype-visualizer/upstream`.

## Classroom workflow

- Choose **Programm**, **Geteilt** or **Simulation**. Drag the divider or
  focus it and use the arrow keys. **50/50** restores equal panes. The
  split changes from side by side to stacked on portrait tablets. Each
  orientation retains its proportions while the tool is open. If both
  panes cannot fit, switch between them with the toolbar.
- Drag a rover, hill, rock or marker from the left palette onto the map.
  The preview snaps to the destination. Release outside the playable
  area to cancel. Tapping the tool and then a field is also supported.
- Right-click an object, press and hold on touch, or use Shift+F10 on
  the focused grid cell. **Aktionen** opens the same menu for the selected
  object. **Duplizieren** copies a hill, rock or marker to the next cell
  you choose, preserving its properties. The scenario has one programmed
  rover. Dragging it from the palette again repositions it.
- In **Auswahl**, drag an object to a playable cell or select it and tap an
  empty cell. **Verschieben** also accepts occupied destinations. A cell can
  hold one of each kind in the editor. Tap a stack repeatedly to cycle
  through it, or select an item from **Objekte und Koordinaten**.
- Use the arrow keys and Enter on the board for selection and placement.
  Escape cancels a drag or clears the selection. **Feld über Koordinaten
  wählen** offers larger targets when the grid scales below 44 CSS pixels.
- **Löschen** or the Delete key removes the selected object. **Entfernen**
  erases the top object in the tapped cell. Deleting the rover leaves the
  other objects and source intact. Place one with **Rover** to re-enable
  compilation, execution and manual controls. Placing it on itself or
  choosing **Drehen** turns it clockwise.
- Paste one class extending `Rover`. Suggestions appear while typing or
  with **Vorschläge** and Ctrl+Space. Select with the arrow keys and Enter,
  or tap an entry. The first compiler problem is underlined after a short
  typing pause. Tap the message to jump to the source position.
  **Kompilieren** checks the entire class and
  reports the first error with a source position. Act and Run compile
  automatically. Act runs one complete `public void act()`. Run leaves
  one speed-controlled tick between completed calls. Instance fields and
  the world persist between calls.
- Pause freezes the displayed frame and remaining delay. Resume continues
  the suspended call. Reset terminates the worker, clears the console and
  restores the edited starting layout. Editing source or recompiling starts
  fresh. Reset also switches between manual and programmed operation.
- Open the rover menu or **Rover steuern** for manual controls. They show the outcome
  of individual commands and clear messages after 2.5 seconds. The Java
  mode exposes intermediate frames, including rock analysis.

## Runtime choice

A local synthetic probe of the pinned Online-IDE compiler
(`c039e8a7d510fa46be3884d0f63f9a247ec93a68`) registered a native Rover
via `JavaCompiler.setAdditionalModules`. An extending class called its
inherited method four times through nested loops and a helper. Advancing
`Interpreter.scheduler.run(1)` exposed the intermediate calls and output.
The scheduler can be stepped, but both incrementing 2147483647 and folding
`2147483647 + 1` produced 2147483648. OpenJDK 21 produced -2147483648.
The vendor's default SystemModule also registers HTTP, WebSocket and file
APIs. Adding a library alone cannot provide the required isolation and
integer semantics. Changing shared code generation would affect the ADT tool.

The PoC therefore uses the restricted AST fallback for execution. The vendor
and its GPL-3.0 notices remain unchanged.

- `Workspace.tsx` uses react-resizable-panels for accessible keyboard and
  touch resizing, as in the mBot2 workspace. Hidden panes stay mounted so
  editing history, world state and the running mission survive layout changes.
- `JavaEditor.tsx` reuses CodeMirror from the SQL tool. Its Java language
  extension supplies highlighting and an incremental Lezer tree. The
  completion provider uses that tree for declaration suggestions and the
  compiler's method signatures for Rover calls. Suggestions are hints,
  with no guarantee of type correctness in incomplete expressions.
- The lint extension displays the first problem from `java/check.worker.ts`.
  This separate worker runs the same restricted compiler without evaluating
  student code. Editing cancels pending checks. Editor and panel packages
  are bundled locally. Their MIT notices are in
  `public/mars-rover-third-party-licenses.txt`.

- `java/syntax.ts` tokenizes source. `parser.ts` builds an AST using
  recursive descent and precedence parsing. `check.ts` binds variables,
  validates scopes, signatures and types, and tracks constant expressions.
- `java/runtime.ts` evaluates checked nodes directly. Generator delegation
  retains local frames and loop positions through delays. Java values never
  select JavaScript properties or execute as code. Calls resolve to student
  methods or an explicit set of scenario and string operations.
- `java/mission.worker.ts` compiles and advances at most 2,000 checkpoints
  per request, including in empty loops. `java/player.ts` requests one
  slice at a time and schedules the next after each delay. Pause buffers
  an outstanding reply. Reset and unmount terminate the worker and discard
  stale replies. Vite resolves the worker relative to the build base.
- `world.ts` owns the independent 16 × 12 simulation. `layout.ts` edits
  the starting layout, which can temporarily lack a rover. Only complete
  worlds enter the runtime. Picking and drawing share the order of hills,
  rocks, markers and rover from back to front.
- `WorldView.tsx` renders the 800 × 600 logical world as inline SVG.
  `useBoardPointer.ts` handles pointer capture and snapped previews.
  `WorldEditor.tsx` commits edits on release and locks during simulation.
  `MarsRover.tsx` manages the program and the edited starting layout.

## Supported subset

One class with optional `import greenfoot.*;` or `import greenfoot.Greenfoot;`,
instance fields, typed helper methods, parameters, returns, local variables,
`this`, `int`, `boolean`, `String`, `void`, assignment, increment/decrement,
arithmetic, comparisons, short circuiting, `if` / `else`, `for`, `while`,
`do-while`, string concatenation, `isEmpty()`, `equals(String)` and
`System.out.println`. Integer arithmetic wraps to 32 bits and division
truncates towards zero. String literals and constant concatenations are
interned. Runtime concatenation creates a new reference. This matters for
the scenario's direction checks, which use reference equality.

The in-app command list covers the allowed Rover methods and
`Greenfoot.delay(int)`. No arbitrary object construction, extra classes,
method overloads, arrays, exceptions, general Java libraries or other
Greenfoot actors are programmable. Use one declaration per statement and
decimal integer literals. Diagnostics and definite assignment checks cover
this subset and can differ from javac. Limits include 50,000 source
characters, 64 active method calls, 32,768 characters per concatenation,
2,048 non-rover actors and the latest 8,192 console characters.

## Graphics and privacy

The template credits Thomas Kempe and David Tepaße. Public redistribution
rights for its graphics have not been established. The built-in drawings
are original vector shapes in `Artwork.tsx` and `WorldView.tsx`. They
scale with the board and require no image downloads. Only the optional
PNG mode uses a Canvas layer in `renderer.ts`. Messages and selection
remain SVG in both modes. Under **Originalgrafiken → ZIP auswählen**,
authorized users can select the original unmodified Planetenszenario ZIP.
`textures.ts` checks the archive size and SHA-256 digest locally, decodes
only the seven named PNGs and uses the original 50 × 50 tiles and 500 × 50
display. This requires a secure context, Web Crypto, raw Deflate support
and ImageBitmap. The file is never executed. Selecting standard graphics
or leaving the tool releases the bitmaps.

Only toolbox resources and the same-origin workers are loaded. The tool
does not persist, upload or log files, layouts or source. No remote
compiler, analytics, account, external assets or storage APIs are used.
Keep scenario archives, original assets, private solutions, traces and
screenshots of private code out of source, tests, build inputs and logs.

## Validation and limits

Public tests are synthetic. They exercise typing, evaluation order, integer
and string semantics, delayed nested calls, infinite loops, movement,
layering, selection, palette drops, duplication, long press, pointer
cancellation, rover removal, keyboard controls, reset, completions and
stale diagnostics. The reserved-row test records
a synthetic trace checked against the supplied scenario classes running
with the [Greenfoot 4.0.0 desktop runtime](https://www.greenfoot.org/download)
on OpenJDK 21 with a virtual display. The north guard and the subsequent
position check both display the blocked message. Other edges first incur
the move delay. The desktop speed curve is not reproduced.

In a private local check, 18 unmodified files completed one Act with matching
coordinates, rotation and marker locations at every delay and at completion,
plus matching console output. A harness used the desktop runtime's paint
callback at delays. Sixteen ran from (4, 5) facing east with a marker at
(5, 5) and a steep hill at (7, 5). Two further files used a marker on each
playable cell. Two files had unresolved calls in both javac with the supplied
classes and the browser subset. No reference source was corrected or embedded.

A desktop simulation-thread probe completed the active Act after Pause
interrupted a delay. The browser deliberately suspends mid-Act so even
unbounded loops can be stopped. Timing, display pixels, repeated cycles
on every mission, rotated sprite intersections and selection among
overlaps have not been established as identical. The model uses cell
occupancy and deterministic editor defaults of 45° slope and 12% water.
Browser checks on local stable and nested preview builds included Chromium,
Firefox and WebKit. Physical iPad Safari, pinch zoom and classroom use still
need verification before rollout.
