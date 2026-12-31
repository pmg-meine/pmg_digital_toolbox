# mBot2 simulation

The model adapts the differential-drive conventions, provisional dimensions and four probe geometry from [mbot2-sim](https://github.com/pedro-bonifacio/mbot2-sim), commit b26aa4aa05466c040d567ccc2131d43522009f26, by Pedro Bonifácio (MIT; see UPSTREAM-LICENSE). The original application's UI, Blockly integration and assets are not included. The declarative environments are independent of serialization and inspired by its level format.

Coordinates are centimetres, +x right, +y down, heading clockwise from +x; speeds are forward-positive RPM on both wheels, angles are degrees at the API boundary. Physical parameters, ideal sensors and motors are provisional and have not been verified on hardware. The MicroPython adapter accounts for mirrored motor orientation. Simulation state is transient; optional Blockly program storage is described below.


## Creating an environment with Inkscape

Each directory under `environments/` contains exactly two required source files:

- `environment.json` describes the world, physical obstacles and mission.
- `ground.svg` is the authoritative visual and sensor-visible floor.

1. Copy an existing directory and give it a new directory name and unique JSON id.
2. In Inkscape, set the document page to the environment size (for example 200 × 150 cm). In Document Properties, set the viewBox to `0 0 200 150`. The document dimensions can use cm, mm, in, px, pt or pc, provided their ratio matches the world dimensions. One viewBox unit is one simulated centimetre.
3. Draw on the page using fills, strokes, rectangles, ellipses, polygons, Bézier paths, groups and transforms. Save as Inkscape SVG. Use a white background or leave transparent areas, which are treated as white. Inkscape metadata and namespaces are supported. Convert any text to paths. Use local vector shapes and internal references; external URLs, scripts, fonts and embedded images are unsupported.
4. Edit `environment.json`. Its version must be 2, heading is in radians, positive X right and positive Y down. The robot's spawn is its centre; heading 0 points right. Coordinates and dimensions are in centimetres.
5. Start `npm run dev` or rebuild. The directory is discovered automatically, and the scenario appears in the selector. Editing the SVG or JSON refreshes the development page. A validation error identifies the directory and invalid field.

### Annotated example

The following is valid JSON for a simple target mission. The annotations below explain the fields.

```json
{
  "version": 2,
  "id": "drive-to-target",
  "title": "Fahre zum Ziel",
  "width": 200,
  "height": 150,
  "groundTexture": "ground.svg",
  "pixelsPerCm": 8,
  "spawn": { "x": 30, "y": 75, "heading": 0 },
  "obstacles": [{ "x": 130, "y": 45, "width": 10, "height": 60 }],
  "zones": { "target": { "x": 100, "y": 60, "width": 20, "height": 30 } },
  "goals": [{ "type": "stop", "zone": "target" }, { "type": "noCollision" }],
  "timeLimit": 30
}
```

- `id` must be unique, using lowercase letters, digits and hyphens.
- `width` and `height` define the arena's physical dimensions and SVG viewBox.
- `pixelsPerCm` is optional and defaults to 8. The raster uses rounded pixel dimensions and is limited to 16 million pixels per environment.
- `obstacles` are collision rectangles within the arena. Only these and the arena boundary block movement or reflect ultrasonic rays.
- `zones` are named rectangular mission regions. Draw their coloured markers in the SVG if the ground sensors should see them.
- `goals` can require reaching a zone (`reach`), stopping in it (`stop`), or avoiding collisions (`noCollision`). A reach goal remembers that its zone was visited until reset. `timeLimit` is optional and measured in simulated seconds.

A matching ground file could be:

```svg
<svg xmlns="http://www.w3.org/2000/svg"
     width="200cm" height="150cm" viewBox="0 0 200 150">
  <!-- White floor and an editable green target marking. -->
  <rect width="200" height="150" fill="white"/>
  <rect x="100" y="60" width="20" height="30" fill="#00b400"/>
  <!-- A curved black marking is visible to the RGB sensors. -->
  <path d="M30 75 H70 Q85 75 90 60" fill="none"
        stroke="black" stroke-width="2" stroke-linecap="round"/>
</svg>
```

### Asset pipeline and sensor sampling

The Vite plugin discovers all environment directories, validates metadata and SVG alignment, and rasterizes the ground with resvg at build time (or on dev-server module load). The original SVG is delivered as a same-origin Vite asset using the deployment base path. The generated PNG is embedded as compact base64 in the lazy simulator module and decoded with fast-png into RGBA pixels once at module load. It is also available as a PNG data URL for 3D rendering. The development server watches the source files and regenerates assets on edits. No generated files need to be committed.

The engine receives a `GroundTexture` with a world-coordinate sampling method. Node callers can use `loadEnvironmentAssets` and `decodeGroundTexture` directly or import the Vite environment module in Vitest. No browser APIs are needed for simulation or PNG decoding.

For each sensor, its physical position is transformed by the robot heading. Pixel coordinates are calculated using floor(x / worldWidth × pixelWidth) and floor(y / worldHeight × pixelHeight). Coordinates outside the half-open ground bounds return white. Transparent and partially transparent pixels are composited onto white. Antialiased edges use the actual sampled RGB without snapping to a palette. Brightness is the rounded arithmetic mean of RGB. Black/line detection requires all channels ≤ 100; white requires all channels ≥ 200. Red, green and blue require the corresponding channel ≥ 100 and at least 45 above both others. Other colours are classified as unknown. Grid, mission outlines, obstacles, robot and debug overlays are separate SVG layers.

### Troubleshooting

- If the artwork looks offset, check that the viewBox starts at 0,0 and its dimensions equal the JSON world. Resize the artwork with the page in Inkscape if necessary.
- If the build reports an aspect-ratio error, check the page dimensions in Document Properties.
- If colours differ near an edge, increase the texture resolution or use a wider solid marking. Thin lines can fall between probes.
- If a drawn wall is not solid, add its physical rectangle to the metadata.
- If an environment is absent, check the directory structure, unique id, valid JSON and the dev-server error output.

The examples remain idealized. Rasterization uses `@resvg/resvg-js` (MPL-2.0) and `@xmldom/xmldom` (MIT) at build time; `fast-png` (MIT) decodes the derived PNG locally. The bundled decoder and its MIT dependencies are credited in `public/mbot2-third-party-licenses.txt`. No runtime fonts or external resources are fetched, and simulation data remains in memory.

## Optional 3D visualization

The 2D SVG view is the default. The 3D view is loaded on demand and consumes the
same environment, trajectory and snapshots. Changing views does not alter the
simulation runtime or controller. The camera can orbit, pan and zoom using
mouse or touch; overview, overhead and robot-following presets are available.
WebGL initialization failure offers a return to the SVG view.

Three.js uses centimetres: simulation (x, y) maps to (x, elevation, y), and
clockwise simulation headings map to negative Y-axis rotations. The ground
plane uses the generated PNG, with its top row mapped to world y=0 and alpha
composited onto white as in sensor sampling. Optional obstacle `heightCm`
must be positive and defaults to 15 cm. It affects visualization only.
The perimeter outline represents the physical arena boundary.

The procedural robot uses model length, width, wheel diameter, track width
and sensor offsets. Visual dimensions such as the 2 cm chassis height,
1.6 cm clearance, 2 cm CyberPi height and motor housings are provisional.
Wheel rotation comes from the encoders. Overlays use snapshot rays and
ground sensor positions. Mission zone outlines can be toggled in either view. The 3D renderer limits device pixel ratio to 2,
uses local assets, and releases its scene resources on unmount.

## Blockly programming

The simulator opens in **Blockly**. The **Steuerung** menu also offers [MicroPython](python/README.md) and three
built-in demos. Only blocks connected to the mandatory start block run. The editor and interpreter
are lazy-loaded. The workspace survives changes of scenario and visualization.
Changing control mode or resetting the environment cancels execution.
The editor is locked while running or paused.

The integration follows the upstream [execution architecture](https://github.com/pedro-bonifacio/mbot2-sim/blob/main/docs/ARCHITECTURE.md):
separate block definitions, ES5 generation, interpreter steps and an explicit
robot API bridge. PMG uses its existing fixed simulation timestep to schedule
interpreter instructions. The implementation is original and shares the same
engine with the built-in controllers.

- `blockly/blocks.ts` registers German block definitions, categories and
  standard Blockly blocks. Motor speeds are forward-positive RPM; distance
  is cm; encoder and gyro angles are degrees; time is seconds.
  L2, L1, R1, R2 denote the four physical probes from leftmost to rightmost.
  These labels are simulator conventions pending hardware verification.
- `blockly/generator.ts` maps block semantics to ES5 calls. Instrumentation
  reports safely quoted block IDs before statements, including loop iterations.
- `blockly/program.ts` creates a fresh JS-Interpreter and exposes explicitly
  named operations using primitive arguments and the common RobotAPI only.
  The mappings and argument checks live in `blockly/robotAdapter.ts`.
  An individual motor command retains the other commanded speed. The numeric
  input checks reject invalid arguments. At most 500 interpreter instructions
  run per 1/60 s simulation tick, even during polling loops. Waiting records a
  simulated-time deadline; interpreter steps resume when that deadline is
  reached. Pause suspends both clocks; stop, reset, collision and completion
  discard pending operations and stop motors. Errors stop motors and are
  shown in the program console. Rendering has its own schedule.
- **Ausgabe → gib aus** maps Blockly’s `text_print` to the interpreter’s
  `printValue` operation. It displays text, numbers and booleans as plain text in
  **Programmausgabe**. The last 100 entries (up to 512 characters each) stay in
  memory through pause, stop and completion. Starting a new run clears them.
- `blockly/serialization.ts` uses Blockly JSON serialization inside a version 1
  wrapper. Imports are bounded to 500 KB and 1,000 supported blocks, validated
  in a temporary workspace and never run automatically. The editor initially
  keeps programs in memory. Selecting automatic local saving explicitly reads
  and restores the previous workspace, if present, then saves changes under
  `pmg-mbot2-blockly-program-v1`. Unchecking or deleting the local copy removes
  that key alone. Export and import use device files. Optional transfers to
  the iPad app require an explicit request. See the [hardware guide](hardware/README.md)
  for pairing, privacy, screenshots and the physical validation checklist.
- `blockly/examples.ts` provides straight travel with waiting, a timed square,
  ultrasonic stopping and a four-probe line follower. The last two use only
  simulated sensor readings and public motor operations. **Abstand ausgeben**
  prints a label followed by the current ultrasonic distance in cm.

To add a robot block, define its typed inputs and output in `blocks.ts`, add
it to the toolbox and supported types, register its JavaScript generator, then
expose the corresponding validated primitive operation in the interpreter.
Add its Upload-mode mapping to `blockly/pythonGenerator.ts` and headless tests for
both execution paths. **MicroPython-Vorschau** generates an independent source
copy for the text editor or download. The editor runs it through the same
worker as handwritten code. Blockly Start retains ES5 for live highlighting.
See [API coverage, evidence, limitations and rebuild instructions](python/README.md).
The motor orientation and sensor labels, timed turning and ideal sensor values
must be calibrated before transferring programs to physical robots.

Blockly 12.5.1 and JS-Interpreter 6.0.2 (Apache-2.0) run locally; only the
Blockly media needed by the editor is served from the same origin under the
Vite base path. The media directory contains the license and attribution.
Audio feedback is disabled. See `public/mbot2-third-party-licenses.txt` for notices.

## Placing the robot

Select **Szenario** in the simulation pane to load a map. In the **2D** view,
drag the robot with a mouse or finger and drag the round arrow to aim it.
The two rotation buttons turn it in 15° steps. With keyboard focus on the robot,
arrow keys move it by 1 cm, Shift + Left/Right turn it by 5° and Escape deselects.
Dragging the background still pans the map.

**Stopp** releases the robot for placement. **Pause** keeps it locked for
**Fortsetzen**. **Start** after stopping creates a fresh program execution at
the current pose. Only **Zurücksetzen** or a scenario or controller change
restores the initial simulation state.

Placement goes through the simulator outside `RobotAPI`. The rotated footprint
must fit inside the map and clear obstacles. Moving the robot by hand starts a
new trajectory, preserves elapsed time and encoders, and updates the relative
gyro by the angle turned. The heading wraps at 360° while the gyro retains
the signed rotation. Sensors and both views use the same updated snapshot.
After contact, a new run can reverse away. The mission remembers a collision
until the simulation resets.

## Responsive workspace

`Workspace` arranges one editor (including its own header actions) and one
output pane. The toolbar and both pane contents come from the parent.
`Mbot2` owns the simulation runtime, execution and shared snapshot. To use
another editor later, supply its content and toolbar actions in the same
slots and connect its controller in the parent.

The simulator imports the MIT-licensed `Group`, `Panel` and `Separator`
from react-resizable-panels 4.28.1. Drag the divider or focus it and use
arrow keys. A ResizeObserver selects a split from the available dimensions.
Only pointer and keyboard layout changes update the two in-memory percentages.
Layout changes do not use storage or make any network requests.

Choose **Programm** and **Simulation** under **Arbeitsbereich**. At least
one stays visible. When space is tight, checking one switches directly to
that pane. The hidden pane stays mounted and inert. Blockly resizes on
reveal, and the previous split returns when space permits.

The dropdown next to **Szenario** controls **2D** and **3D** independently
of the workspace layout. Both views share the snapshot and trajectory.
Each view has its own **Kamera** and **Einblendungen** menus at the top
right. Press Escape to return to the trigger or tap outside to dismiss.
The plus and minus buttons zoom the 2D map from 50% to 400% or adjust the
3D distance to the orbit target. In small views they move into **Kamera**,
which also resets the view. Pan, zoom, presets and layer choices survive
view switches. The Three.js scene loads on first use and stops drawing
when hidden. **Messwerte** shows the four probes in physical order.
**RGB** opens detailed live readings.

With only **Programm** checked, the **Simulation** button at the bottom
right opens the same output in a non-modal window. Drag the arrows at the
top left to move it or the diagonal grip to resize it down to 176 × 164 CSS
pixels. Both work with mouse, touch or the arrow keys after focusing the
handle (Shift for larger steps). Compact windows hide the readings panel
and lower-right grip to leave space for the map.

**Vollbild im Simulationsfenster** fills the floating window with the
selected views. The top-left handles and 2D robot placement remain usable.
The upper-right button or Escape restores the controls. This setting is
independent of Toolbox fullscreen. Close the window with × or Escape.
Closing returns focus to the launcher and leaves execution running.
Switching layouts closes the window. Its size and position stay in memory
until the simulator unmounts and are constrained to the current viewport.

Only **Vollbild im Simulationsfenster** overlays **gib aus** lines at the
bottom of the window. Up to ten recent lines stack upwards as space permits.
Each expires three seconds after printing, even while the program is paused
or the window is outside fullscreen.
Reduced motion skips the animation. The full **Programmausgabe** panel
retains the last 100 lines independently of the overlay.

Screenshots from the static preview in Chromium show the
[desktop split at 1440 × 900](screenshots/desktop.png),
[focused tablet editor at 1024 × 768](screenshots/tablet.png),
[floating simulation in program focus at 1366 × 768](screenshots/window.png),
[same window in fullscreen mode](screenshots/window-fullscreen.png) and
[simultaneous 2D and 3D views at 1024 × 768](screenshots/dual.png).
