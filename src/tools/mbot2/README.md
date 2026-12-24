# mBot2 simulation

The model adapts the differential-drive conventions, provisional dimensions and four probe geometry from [mbot2-sim](https://github.com/pedro-bonifacio/mbot2-sim), commit b26aa4aa05466c040d567ccc2131d43522009f26, by Pedro Bonifácio (MIT; see UPSTREAM-LICENSE). The original application's UI, Blockly integration and assets are not included. The declarative environments are independent of serialization and inspired by its level format.

Coordinates are centimetres, +x right, +y down, heading clockwise from +x; speeds are forward-positive RPM on both wheels, angles are degrees at the API boundary. Physical parameters, ideal sensors and motors are provisional and have not been verified on hardware. Mirrored motor orientation requires a future hardware adapter. No user data is stored or transmitted.

Version 1 environments distinguish physical obstacle rectangles, ground line strokes and coloured rectangular patches, and named mission zones. Goals can require reaching a zone, stopping in a zone, or avoiding collisions; an optional time limit is measured in simulated seconds. Ground strokes are drawn over patches. A reach goal remembers that its zone was visited until reset. The examples and their measurements are idealised, not a hardware compatibility guarantee.
