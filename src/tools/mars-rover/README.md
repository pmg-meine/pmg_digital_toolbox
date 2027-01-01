# Mars-Rover programmieren

Open `/#/werkzeuge/mars-rover` below the toolbox base. Run `npm ci` and
`npm run dev` from the repository root. No JDK is needed by students or
by the build. Use `npm test -- src/tools/mars-rover` for focused tests,
then `npm run check`, `npm test` and `npm run build` for the whole app.
The ADT and formatter suites run with
`npx vitest run src/visualizer/visualizer.test.ts src/rover/allman.test.ts`
in `vendor/abstract-datatype-visualizer/upstream`.

## Classroom workflow

- Use **Ansicht** to show **Programm**, **Simulation** or both. At least
  one pane stays visible. Small screens show one pane at a time.
  Drag the divider or focus it and use the arrow keys. The split changes
  from side by side to stacked on portrait tablets. Each orientation
  retains its proportions while the tool is open.
- Drag a rover, hill, rock or marker from the left palette onto the map.
  The preview snaps to the destination. Release outside the playable
  area to cancel. Tapping the tool and then a field is also supported.
- Tap an object to select it. Tap a stack repeatedly to cycle through
  the objects or choose one from **Objekte und Koordinaten**. Tap an
  empty cell to clear the selection. Drag from an empty cell with a
  mouse, pen or finger to select all objects in a rectangle, including
  stacked objects. Scroll outside the map while editing.
- Drag any selected object to move the selection together. Right-click
  or press and hold a selected object for **Löschen**. The object list
  also lets you select or delete individual objects. Selections without
  the rover offer **Verschieben** and **Duplizieren**. For a move or copy,
  choose the new cell for the object whose menu you opened. Relative positions and properties are preserved.
  All objects must fit in the playable area with at most one of each kind
  per cell. The two turn buttons in the rover menu change the starting
  direction. The calls under **Funktionen** act on the simulation.
- Use the arrow keys and Enter on the board for selection and placement.
  Shift+arrows extends a rectangle. Shift+F10 opens the context menu.
  Press M to move the selection with the arrow keys and Enter.
  Escape cancels a drag or clears the selection. Delete removes it.
- Deleting the rover leaves the source intact. Place one with **Rover**
  to re-enable compilation, execution and manual controls. Dragging it
  from the palette again repositions it. Placing it on itself turns it
  clockwise.
- Paste one class extending `Rover`. Suggestions appear while typing or
  with Ctrl+Space. Use the arrow keys and Enter or tap an entry.
  Tap the first error below the editor to jump to it.
  **Formatieren** and Monaco's Format Document shortcut (Shift+Alt+F or
  Ctrl+Shift+I on Linux) use Allman braces and four spaces per level.
  Ctrl+Z undoes formatting.
- The hammer compiles the entire class. **Act** compiles automatically
  and runs one complete `public void act()`. Press Act again for the next
  cycle. Instance fields and the world persist between calls.
- Pause freezes the displayed frame and remaining delay. Resume continues
  the suspended call. Reset terminates the worker, clears the console and
  restores the edited starting layout. Editing source or recompiling starts
  fresh. Reset also switches between manual and programmed operation.
- Select a method under **Funktionen** to call it. Read-only queries
  such as `getX();` show their result in a tooltip and also work between
  Act cycles. Manual actions change a separate live frame. Messages
  clear after 2.5 seconds. The Java mode exposes intermediate frames,
  including rock analysis.

## Debugging in class

Select **Ansicht → Debugger** to open the controls below the editor.
Tap a line number or the gutter to toggle a breakpoint. A filled red
dot marks a compiled instruction. An outline marks an unresolved line.
**Act** respects breakpoints even with the panel closed. The panel and
source appear when execution stops. Use the horizontal divider to resize
the panel and the down chevron to collapse it.

| Control | Shortcut | Effect |
| --- | --- | --- |
| Haltepunkt umschalten | F9 | Toggle the current line |
| Alle Haltepunkte entfernen | | Clear all markers |
| Einzelschritt | F10 | Step over a call |
| Hineinspringen | F11 | Enter a student method |
| Herausspringen | Shift+F11 | Return to the caller |
| Fortsetzen | F5 | Continue the current Act |
| Zurücksetzen | Shift+F5 | Terminate the worker and keep the code and markers |

F10 or F11 starts at the first mapped statement, including constructor
code when present. The gold arrow marks the next instruction. Select an
entry under **Aufrufstapel** to see that invocation's variables and call
site. The arrow remains on the executing frame. **Variablen** highlights
changed values and expands arrays, lists and objects. Hovering a variable
uses the selected frame when Monaco resolves the declaration. **Konsole**
shows output and opens on errors and completion. Browser or device keys
can take precedence over shortcuts. All actions have button equivalents.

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
  built-in tokenizer, completions, signatures, hover, symbol
  highlighting, theme manager and error markers. The live compiler
  updates diagnostics without starting a program. Monaco follows pane
  resizing automatically. Unmount disposes the editor, model and theme
  observer and removes the entire frame.
- The Rover frame registers its own Monaco document and on-type
  formatters in `src/rover/allman.ts`. They use the vendored Java lexer
  to edit only whitespace between tokens. Typing an opening brace
  adjusts that brace alone. Document formatting focuses on blocks and
  statement boundaries, leaving expression spacing largely intact.
  Other Online-IDE hosts keep their regular formatter.
- For one mission file, a file tree and class diagram would occupy
  board space with little benefit. The REPL remains outside the Rover
  environment. The debugger uses the worker bridge described below.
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
  time. Pause freezes the clock and requests inspection at the current
  slice boundary. Reset, editing and unmount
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

## Debugger bridge and limits

- Online-IDE's `BreakpointManager` and `JavaDebugger` assume an editor
  and live interpreter in one window. The Rover frame instead keeps
  tracked Monaco decorations in `editorDebug.ts`. After each compilation
  both sides use `Module.findStep` and the same exact-line filter. One
  marker binds the first mapped instruction starting on that line.
  Compiler-generated zero-width jumps and implicit returns are skipped.
  Split complex statements onto separate lines for finer control.
- The worker uses Online-IDE's `Step.setBreakpoint`, interpreter pause
  state and thread resume flag. Step over and out use
  `Scheduler.runSingleStepKeepingThread(false, ...)` and `stepOut`, which
  mark the thread's current call depth. An explicit breakpoint interrupts
  either operation. The synchronous step-into path in `executeOneStep`
  cannot yield intermediate simulation frames. Mission advances the same
  scheduler one instruction at a time until the next mapped student
  position. Native animation frames and remaining delays are drained
  before the next Java stop. Pause during an animation shows the native
  call in progress. The driver ends every command at the Act boundary.
- `inspection.ts` uses `DebuggerCallstackEntry`, symbol-table scopes,
  stack offsets and declared Java fields. The worker keeps the last
  student position per call depth for callers and uncaught exceptions.
  The UI receives bounded copies at stops only. Frame selection, object
  expansion and hover are local and cannot advance the interpreter.
  There is no expression evaluator or editable runtime state.
- The inspector shows at most 64 student frames, 64 locals or parameters
  per group, 40 children per expansion and four nested levels. Separate
  120-value budgets apply to each frame's stack values and receiver.
  Strings are shortened after 200 characters. Cycles show ↩. Native
  lists with array storage can be expanded. Other library internals and
  static fields are omitted. Highlighting compares displayed values
  across stops. Some unmapped compiler steps and native errors lack a
  source position or inspectable frame.

## Java scope and isolation

Use one direct subclass of `Rover` with a no-argument constructor and
`public void act()`. Both `import greenfoot.*;` and
`import greenfoot.Greenfoot;` work. Online-IDE supports additional helper
classes, constructors, fields, overloads, loops, arrays, strings and
`System.out.println`. Monaco completions describe the simulation API. There is one world and one controllable rover.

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

The synthetic `MeinRover` fixture in `java/online.test.ts` exercises
breakpoints before each move, changes to loop counters and fields, nested
calls, repeated Acts and stepping out. Also check marker tracking after
inserting lines, suspended reset, keyboard shortcuts, the vertical
divider and runtime hover in the browser. Physical iPad Safari still
needs testing for gutter taps, the software keyboard, rotation and
touch resizing before classroom rollout.

## Graphics and privacy

The template credits Thomas Kempe and David Tepaße. Public redistribution
rights for its graphics have not been established. The built-in drawings
are original vector shapes in `Artwork.tsx` and `WorldView.tsx`. They
scale with the board and require no image downloads. The ZIP picker is no
longer mounted. The optional bitmap renderer remains covered by tests.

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
