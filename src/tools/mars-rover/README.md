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
- Tap an object to select it. Tap a stack repeatedly to cycle through
  the objects or choose one from **Objekte und Koordinaten**. Tap an
  empty cell to clear the selection. Drag from an empty cell with a
  mouse, pen or finger to select all objects in a rectangle, including
  stacked objects. Scroll outside the map while editing.
- Drag any selected object to move the selection together. Right-click
  or press and hold a selected object for **Verschieben**, **Duplizieren**
  and **Löschen**. For a move or copy, choose the new cell for the object
  whose menu you opened. Relative positions and properties are preserved.
  All objects must fit in the playable area with at most one of each kind
  per cell. Selections containing the single programmed rover cannot be
  copied. The rover menu also offers **Rover drehen** and manual commands.
- Use the arrow keys and Enter on the board for selection and placement.
  Shift+arrows extends a rectangle. Shift+F10 opens the context menu.
  Escape cancels a drag or clears the selection. Delete removes the
  selection. **Feld über Koordinaten wählen** offers larger targets
  when the grid scales below 44 CSS pixels.
- Deleting the rover leaves the source intact. Place one with **Rover**
  to re-enable compilation, execution and manual controls. Dragging it
  from the palette again repositions it. Placing it on itself turns it
  clockwise.
- Paste one class extending `Rover`. Suggestions appear while typing or
  with **Vorschläge** and Ctrl+Space. Select with the arrow keys and Enter,
  or tap an entry. Online-IDE underlines compiler problems.
  Tap the first error below the editor to jump to it. Hover over a method
  for help. Use Shift+Alt+F (Ctrl+Shift+I on Linux) to format and Ctrl+Z to undo.
  **Kompilieren** checks the entire class and
  reports the first error with a source position. Act and Run compile
  automatically. Act runs one complete `public void act()`. Run leaves
  one speed-controlled tick between completed calls. Instance fields and
  the world persist between calls.
- Pause freezes the displayed frame and remaining delay. Resume continues
  the suspended call. Reset terminates the worker, clears the console and
  restores the edited starting layout. Editing source or recompiling starts
  fresh. Reset also switches between manual and programmed operation.
- Open the rover menu for manual controls. They show the outcome
  of individual commands and clear messages after 2.5 seconds. The Java
  mode exposes intermediate frames, including rock analysis.

## Online-IDE integration

The ADT visualizer and Rover share Martin Pabst’s vendored Online-IDE
(`vendor/abstract-datatype-visualizer/upstream`, GPL-3.0). Both pages
use the same Vite build, Monaco, Java language providers, compiler and
runtime sources. The generated directory `public/abstract-datatype-visualizer`
is ignored. There is no Java dependency on the toolbox landing page.

- `JavaEditor.tsx` mounts the same-origin `rover.html` in the programming
  pane. That frame owns a single in-memory `GUIFile` and Monaco model.
  `src/rover/editor.ts` in the vendor tree supplies the workspace methods
  used by Online-IDE providers. `JavaLanguage.registerEditor` registers
  the editor services shared with the full ADT host. Rover uses the
  built-in tokenizer, completions, signatures, hover, formatting, symbol
  highlighting, theme manager and error markers. The live compiler
  updates diagnostics without starting a program. Monaco follows pane
  resizing automatically. Unmount disposes the editor, model and theme
  observer and removes the entire frame.
- For one mission file, a file tree and class diagram would occupy
  board space with little benefit. The full IDE's REPL, debugger and
  execution shortcuts require a local running interpreter. They stay
  in the ADT host. Rover highlights the last student instruction at a
  suspension point using the worker scheduler's program position.
- `src/rover/RoverModule.ts` registers library declarations with
  `JavaCompiler.setAdditionalModules` in both the editor and worker.
  German method comments supply inline help. Only the worker provides a
  simulation. Its native callbacks use the interpreter thread's return
  stack and delegate to `RoverWorld`. Small generators reproduce the
  template's delay sequence during moves, messages and rock analysis.
- `src/rover/mission.ts` resolves the subclass from compiled types and
  adds a separate driver file. The driver constructs one instance and
  calls its `act()` in a loop. The worker-only clock accepts a cycle
  boundary only from that driver. `Interpreter.scheduler.run(1)`
  preserves the Java call stack. Each request ends at a delay, a cycle
  boundary or 2,000 scheduler steps. No implicit timer runs the program.
  `DummyPrintManager` is extended to capture console output. Runtime
  errors report the interpreter's source range when available.
- `java/protocol.ts` describes the editor and worker interfaces.
  `java/player.ts` issues one request at a time and controls simulation
  time. Pause buffers an outstanding reply. Reset, editing and unmount
  terminate the worker and discard stale replies. The browser loads
  the frame and worker relative to Vite's configured deployment base.
- `Workspace.tsx` retains both panes and their state when switching views.
  Its react-resizable-panels MIT notice is in
  `public/mars-rover-third-party-licenses.txt`.
- `world.ts` owns the independent 16 × 12 simulation. `layout.ts` edits
  the starting layout, which can temporarily lack a rover. Only complete
  worlds enter the runtime. Picking and drawing share the order of hills,
  rocks, markers and rover from back to front.
- `WorldView.tsx` renders the 800 × 600 logical world as inline SVG.
  `useBoardPointer.ts` handles pointer capture and snapped previews.
  `WorldEditor.tsx` commits edits on release and locks during simulation.
  `MarsRover.tsx` manages the program and the edited starting layout.

## Java scope and isolation

Use one direct subclass of `Rover` with a no-argument constructor and
`public void act()`. Both `import greenfoot.*;` and
`import greenfoot.Greenfoot;` work. Online-IDE supports additional helper
classes, constructors, fields, overloads, loops, arrays, strings and
`System.out.println`. The in-app command list describes the simulation
API. There is one world and one controllable rover.

`src/rover/CoreModule.ts` explicitly lists the allowed Java classes,
including primitive wrappers, strings, collections, math, exceptions
and an output-only System. The editor uses `prepareSystemModule` to
apply the same list. The worker build substitutes this module for the
full system library and omits editor-only assets. HTTP, WebSocket,
MQTT, file, input, graphics, thread and timer classes are unavailable.
Only the dedicated module worker executes compiler-generated JavaScript.
It has no DOM, no toolbox objects and no source-evaluation API in the Java
library. This is isolation for classroom programs. It does not enforce a
heap quota or constitute a sandbox against compiler vulnerabilities.
A large allocation can exhaust memory. The adapter limits recursion
to 256 interpreter frames and keeps the latest 8,192 console characters.

The pinned compiler uses JavaScript numbers. Post-increment and constant
folding use different code paths. Both produce 2147483648 when adding
one to the maximum Java int. OpenJDK 21 wraps to -2147483648. Large
products can lose precision and constant integer division by zero can
produce Infinity. Runtime division by a zero variable raises an error.
Online-IDE can compare computed strings by value, including direction
arguments. Its definite assignment, literal range and shadowing checks
also differ from javac. The integration keeps the shared code generator
intact. Review these probes when updating the vendor.

## Updating and testing

Start with `vendor/abstract-datatype-visualizer/UPSTREAM.md` and
`README-INTEGRATION.md`. Record the new revision, retain the upstream
licenses and reapply local ADT changes, the shared editor registration,
the interpreter-first import order (cyclic type dependencies), the
Rover adapter and both build entries. Review all allowed native classes
and their methods again. Check esbuild's headless module resolution
and the generated Monaco notices. Keep both package locks in sync.

Run the root checks above. `java/online.test.ts` builds the same worker
into a temporary directory and runs it via Node worker threads with
synthetic inputs. No earlier application build is needed. From the
vendor's `upstream` directory, also run the ADT suite above and
`../../../node_modules/.bin/tsc --noEmit`. Serve the static build at
the configured base and a nested preview path. Check completion,
diagnostics, editing after a runtime error, repeated Act, Pause inside
a loop, Reset, theme switching and both orientations. Open the ADT
visualizer and run its example after changes to shared dependencies.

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

Only toolbox resources and same-origin workers are loaded. The tool
does not persist or upload files, layouts or source. No remote
compiler, analytics, account, external assets or storage APIs are used.
Keep scenario archives, original assets, private solutions, traces and
screenshots of private code out of source, tests, build inputs and logs.

## Validation and limits

Public tests are synthetic. They exercise typing, evaluation order, integer
and string semantics, delayed nested calls, infinite loops, movement,
layering, selection, palette drops, duplication, long press, pointer
cancellation, rover removal, keyboard controls, reset, blocked APIs and
the editor bridge. The reserved-row test records
a synthetic trace checked against the supplied scenario classes running
with the [Greenfoot 4.0.0 desktop runtime](https://www.greenfoot.org/download)
on OpenJDK 21 with a virtual display. The north guard and the subsequent
position check both display the blocked message. Other edges first incur
the move delay. The desktop speed curve is not reproduced.

In a previous private check of the original browser runtime, 18 unmodified files completed one Act with matching
coordinates, rotation and marker locations at every delay and at completion,
plus matching console output. A harness used the desktop runtime's paint
callback at delays. Sixteen ran from (4, 5) facing east with a marker at
(5, 5) and a steep hill at (7, 5). Two further files used a marker on each
playable cell. Two files had unresolved calls in both javac with the supplied
classes and the browser subset. The migration check compared Online-IDE
against that earlier browser implementation on the selected layouts.
All 18 matched for one Act, including intermediate world snapshots,
delays and console output. Both other files still failed compilation.
This comparison did not rerun desktop Greenfoot. No reference source
was corrected or embedded.

A desktop simulation-thread probe completed the active Act after Pause
interrupted a delay. The browser deliberately suspends mid-Act so even
unbounded loops can be stopped. Timing, display pixels, repeated cycles
on every mission, rotated sprite intersections and selection among
overlaps have not been established as identical. The model uses cell
occupancy and deterministic editor defaults of 45° slope and 12% water.
Browser checks on local stable and nested preview builds included Chromium,
Firefox and WebKit. Physical iPad Safari, pinch zoom and classroom use still
need verification before rollout.
