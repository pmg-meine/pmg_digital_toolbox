# Bridge

[Definitions](../schemas/bridge/api.json) · [Local example](../examples/scenarios/local.json)

The client initiates all four calls. The bridge emits changes only after
successful negotiation. The bridge API itself is mandatory.

| Method | Parameters | Result |
| --- | --- | --- |
| `bridge.hello` | `versions`, client `component`, `limits` | Selected `version`, bridge `component`, `limits`, `capabilities` |
| `bridge.getCapabilities` | Empty | Current capabilities |
| `bridge.getStatus` | Empty | Current availability, Bluetooth and permission snapshot |
| `bridge.ping` | Empty | Empty. Tests application reachability even without a robot |

A component provides display `name`, software `version` and `platform`.
Do not use these values for authorization. Follow the [selection rules](versioning.md).
Allow one successful hello per channel establishment or resume. Reject
renegotiation on a live channel with -32018.

Each side's `limits.maxMessageBytes` describes its adapter's receive ceiling
(4,096 to 1,048,576 bytes). Use the smaller of both limits and, remotely,
the broker's session limit in both directions. Adapters handle framing.
A program must fit both the source limit and the serialized request limit.

Capabilities include a `features` list, a `languages` list and
`maxProgramBytes` measured in UTF-8 bytes of decoded source.

| Name | Enables |
| --- | --- |
| `robot` | Scan, connect and status API |
| `robot.reconnect` | Automatic recovery of a lost robot connection |
| `program.upload` | Upload, cancel and status. Requires `micropython` and a positive source limit |
| `console` | Independent output subscriptions |

All optional features depend on `robot`. When upload is absent advertise
zero bytes and an empty language list. A client advertises its acceptable
versions and receive size, then chooses operations from the bridge offer.
A capability change replaces the entire offer. Stop initiating removed
features. Keep status and cleanup available for already accepted operations.

| Notification | Updated field or payload |
| --- | --- |
| `bridge.availabilityChanged` | `availability` is `available` or `unavailable` for robot work |
| `bridge.bluetoothChanged` | `bluetooth` is `ready`, `off` or `unavailable` |
| `bridge.permissionChanged` | `permission` is `undetermined`, `granted`, `denied` or `restricted` |
| `bridge.capabilitiesChanged` | Full capabilities object |

The native app handles permission prompts. Start robot work only when
available, granted and ready. Refuse denied/restricted access with -32004,
unavailable Bluetooth with -32003 and other unavailable states with -32018.
On loss of readiness terminate affected operations and report outcomes.
