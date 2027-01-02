# Remote sessions

[Definitions](../schemas/broker/api.json) · [Pairing](pairing.md) ·
[Resume trace](../examples/scenarios/resume.json) ·
[Termination trace](../examples/scenarios/termination.json)

## Establishment and ownership

The computer initiates pairing. Bind one transport connection to at most
one role in one session. Allocate an independent opaque `sessionId` per
create, including for different tabs, users or sessions behind the same
terminal server address. Never identify, merge or authorize sessions by IP.
Each session has one controlling client and at most one bridge. A bridge
must not share one physical robot with another session.

Keep the browser and native listeners separate on both WS and WSS.
Only the [loopback listener](architecture.md) accepts client creation
and client resume. Only the native listener accepts bridge join and
bridge resume. Validate the [advertised endpoint](pairing.md) against
the configured external transport, including when a proxy terminates TLS.
Return that exact URL on creation and renewal. Enabling local browser WS
does not enable a LAN listener.

| Broker method | Caller and effect |
| --- | --- |
| `session.create` | Unbound local client offers `versions`. Allocate a session and return binding plus `pairing` |
| `session.pairing.renew` | Bound client passes `sessionId`. Atomically replace outstanding pairing information and return `pairing`. Requires an unreserved bridge slot |
| `session.join` | Unbound native bridge sends `sessionId`, `pairingToken` and `versions`. Require an online client, an empty slot and a live credential. Consume it atomically, bind and return binding |
| `session.resume` | Unbound returning participant sends `sessionId`, `role`, `resumeToken` and `versions`. Reclaim its offline slot and return a rotated binding |
| `session.getStatus` | Either bound role passes `sessionId`. Return public binding fields and states of `client` and `bridge` |
| `session.leave` | Either bound role passes `sessionId`. Acknowledge with `{}` and revoke its credentials. A bridge releases its slot. A departing client terminates the session |
| `session.close` | Bound client passes `sessionId`. Acknowledge with `{}` and terminate for both |

A binding includes `sessionId`, selected session `version`, `maxMessageBytes`
for forwarding, remaining lifetime `expiresIn`, configured `graceSeconds`
and a **private** `resumeToken` for this participant alone. Times are integer
seconds. Status omits tokens and reports `online` or `offline` for each
reserved slot, or `absent` for an empty bridge slot. Pairing expiration is
separate. Version mismatch yields -32001 before binding or token consumption.
Wrong roles and cross-session operations yield -32014. Reject occupied
slots and invalid transitions with -32018. A join with a replayed token
always fails with -32012.

After a successful join, resume or bridge leave response, or on detecting
transport loss, inform the other online participant via `session.participantChanged` with
`sessionId`, `role` and `state` (`joined`, `offline`, `resumed` or `left`).
The joining bridge knows the client is online. After resume query status
if peer presence is uncertain. After bridge leave, require explicit renewal
for a replacement, clear old application resources and negotiate afresh.

## Routing

Reserve `session.*` for broker control. Never forward it. Before binding
accept only the appropriate create, join or resume request. After binding
allow only control for that session and role. A paired client sends requests
to its bridge. The bridge sends matching responses and application events
back. Reject role spoofing and forged broker events. Require a new successful
[hello](bridge.md) on first pairing, peer replacement or transport resume.
A missing peer yields -32020. No buffering for later replay.

Correlate by session, sending participant, connection generation and RPC
ID. Record whether each pending request targets the broker or the bridge.
Route a bridge reply only to its original requester, once. Discard unmatched
or stale replies. The broker may reject undeliverable calls with correlated
errors. Validate envelope, role, size and negotiated version, then forward
application traffic unchanged. Do not mix pending maps across sessions
even if IDs or addresses match.

## Recovery and expiry

Retain each role's original endpoint with its private resume credential.
Reconnect only to that exact scheme, host and port and repeat endpoint,
peer and transport checks. The broker MUST enforce the original listener
role and transport on resume. A change of endpoint requires fresh pairing.
Never send a resume token to a replacement endpoint.

Set an absolute session lifetime at creation (at most 86,400 seconds) and
a configurable grace of 1–600 seconds. The broker's clock is authoritative.
Unexpected participant loss reserves that role until its grace deadline.
Invalidate pending routing and pairing tokens. Each disconnected role has
its own timer. A valid resume before both deadlines atomically invalidates
the old credential and transport generation. Reject concurrent or replayed
resumes. Never permit a join to take an offline slot. When both are online
follow [channel recovery](lifecycle.md). If an unpaired client resumes,
renew pairing explicitly.

Terminate on close, client leave, lifetime expiry or the first elapsed
offline grace. Invalidate all credentials, routes and state. Send
`session.closed` with `sessionId` and reason `closed`, `clientLeft`,
`expired` or `graceElapsed` to still-connected participants before dropping
their channels. A stale authorized operation yields -32013. No resume is
possible after termination. A disconnected bridge must locally release
ownership by the earlier of its grace and lifetime deadlines even when
no closure notification arrives.
