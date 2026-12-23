# mBot2 simulation

The model adapts the differential-drive conventions, provisional dimensions and four probe geometry from [mbot2-sim](https://github.com/pedro-bonifacio/mbot2-sim), commit b26aa4aa05466c040d567ccc2131d43522009f26, by Pedro Bonifácio (MIT; see UPSTREAM-LICENSE). The original application's UI, Blockly integration and assets are not included. The declarative environments are independent of serialization and inspired by its level format.

Coordinates are centimetres, +x right, +y down, heading clockwise from +x; speeds are forward-positive RPM on both wheels, angles are degrees at the API boundary. Physical parameters, ideal sensors and motors are provisional and have not been verified on hardware. Mirrored motor orientation requires a future hardware adapter. No user data is stored or transmitted.
