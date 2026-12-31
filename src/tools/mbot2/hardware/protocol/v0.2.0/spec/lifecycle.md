# Channel lifecycle

1. Establish a trusted channel. For remote use [pair](pairing.md) first.
2. The client sends `bridge.hello`. Until success the bridge accepts only
   hello. Session control remains independent.
3. Query bridge status. When ready, scan, stop scanning and connect.
4. After `robot.connected`, subscribe and/or upload. A subscription and an
   upload may coexist. Neither implies the other.
5. Unsubscribe, disconnect and release the channel or close the session.

## Deadlines and loss

Use elapsed time on the enforcing participant. Unless stated otherwise,
a caller SHOULD wait 10 seconds for a response, including an asynchronous
acceptance. On timeout retire the request ID, ignore late replies, and
reconcile via status before retrying. Timeout does not cancel an operation.
For a timed-out handshake or session binding, drop the transport before
another attempt. A lost join or rotated resume reply may require a new
session. Never reuse a spent token.

A bridge MUST end scanning within 30 seconds, resolve a connection or
automatic reconnection within 30 seconds of starting it, expire unanswered
confirmation after 60 seconds and fail unconfirmed transfers after 60
seconds without progress. Execution verification has a separate
[deadline](program.md). Session lifetime and grace are [broker timers](broker.md).

Physical robot link loss and participant channel loss are independent.
A robot reconnect keeps the same logical connection and subscriptions.
On participant loss, discard pending RPCs, stop scanning, end subscriptions
and invalidate hello. The broker MUST discard queued traffic. If an upload
is still cancellable, the bridge cancels it. Otherwise finish tracking its
outcome without starting another transfer. During remote grace retain
exclusive ownership, robot state and the upload ledger. After both peers
are back, repeat hello, query bridge, robot and known upload IDs, and
subscribe again. Do not replay old commands or missed events.

On local teardown, session termination or loss of the bridge's retained
state, release the robot, cancel pending confirmations and revoke access.
Finish any unavoidable physical finalization safely before granting another
owner control. A bridge that lost its ledger MUST NOT resume as if the
session survived. Creating a fresh channel requires fresh user intent for
any new upload.
