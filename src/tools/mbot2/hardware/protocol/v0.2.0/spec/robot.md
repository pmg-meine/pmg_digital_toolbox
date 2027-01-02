# Discovery and connection

[Definitions](../schemas/robot/api.json) · [Trace](../examples/scenarios/discovery.json)

One bridge has one physical robot slot across all clients and sessions.
Reserve it atomically, including while connecting or reconnecting. Require
the [robot feature](bridge.md). Discovery and active connections are
mutually exclusive in 0.2.0.

| Client call | Behavior |
| --- | --- |
| `robot.scan.start` | Empty parameters. Allocate and return a fresh `scanId`. Reject overlapping work with -32018 |
| `robot.scan.stop` | Pass the current `scanId`. Acknowledge with `{}`, then complete the scan |
| `robot.connect` | Pass a discovered `robotId`. Reserve the slot and return `robotId` and a fresh `connectionId`. A busy slot yields -32006 |
| `robot.disconnect` | Pass both IDs. Acknowledge with `{}`, abort connection attempts or release the link, then report disconnection. Reject while uploading with -32008 |
| `robot.getStatus` | Empty parameters. Return active `scanId` or null and `connection` or null. A connection has both IDs and state `connecting`, `connected` or `reconnecting` |

## Event order

- `robot.discovered` first reports each robot in a scan. Further changes use
  `robot.discoveryUpdated`. Both carry `scanId` and a full `robot` with
  opaque bridge-issued `robotId`, advertised `name` (use a display fallback
  if unavailable) and optional `rssi` in dBm. Never require a MAC address.
  Keep IDs stable for the logical channel. A new scan replaces the selectable
  list. An unseen or stale selection yields -32005.
- End once with `robot.scan.completed` and reason `stopped`, `timeout` or
  `unavailable`. Emit no further discoveries under that ID. Wait for this
  event before connecting. Unknown scan IDs yield -32019.
- After acceptance emit `robot.connecting`, then `robot.connected` or
  `robot.connectionFailed`. All connection events carry both IDs. A failure
  includes an [error](errors.md), releases the slot and ends that attempt.
  An explicit disconnect supersedes the pending outcome.
- `robot.disconnected` gives a reason (`requested`, `lost`, `restart` or
  `unavailable`) and `willReconnect`. Explicit disconnect always sets false.
  False releases the slot and ends subscriptions. True requires the
  reconnect feature and retains the slot for the same robot. Emit
  `robot.reconnecting` then `robot.reconnected` or `robot.connectionFailed`
  with the original IDs. During recovery reject new robot-dependent
  operations with -32007. Ignore stale events from retired connections.
  A different physical robot always requires a new selection.
