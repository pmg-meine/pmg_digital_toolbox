# MicroPython upload

[Definitions](../schemas/program/api.json) · [Transition table](upload-transitions.json) ·
[Confirmed](../examples/scenarios/upload-confirmed.json) ·
[Unverified](../examples/scenarios/upload-unverified.json) ·
[Interrupted](../examples/scenarios/upload-interrupted.json)

## Acceptance and identity

`program.upload` takes the connected `robotId`, a fresh client-generated
`uploadId`, display `name`, `language` equal to `micropython`, and `source`.
Accept arbitrary MicroPython text, including empty source, Unicode, partial
lines and programs that exit immediately. Preserve the decoded source
exactly. Never treat the name as a path or insert instrumentation as a
condition of upload. Validate readiness, capability, target and both byte
limits before accepting a new operation. Only one upload may be nonterminal
per bridge. Reject competing uploads with -32008.

A new acceptance returns a status snapshot in `awaitingConfirmation`.
The native bridge MUST obtain affirmative confirmation on the physical
device hosting the bridge before any overwrite. Show the robot identity,
program name, size and overwrite consequence. Bind consent to this exact
source and target. A remote request cannot grant consent. Declining or
letting the prompt expire rejects the operation. Changing the attachment
invalidates consent and fails pending work.

Use `uploadId` as an idempotency key scoped to the owning logical channel.
Generate it before sending, for example as a random UUID. Atomically check
and reserve it before any prompt or work. Keep the parameters or a reliable
fingerprint of their decoded values and the latest snapshot until channel
termination, including during resume. Compare without normalizing source.
Check existing keys before busy or connection checks. An identical retry
with a new RPC ID returns the current snapshot without another prompt,
transfer or restart. Changed parameters under that key yield -32602.
Bound the ledger and reject new IDs with -32017 instead of forgetting keys.
Never retry an uncertain upload automatically across a new session.

## Observing progress

`program.upload.getStatus` takes `uploadId` and returns the current snapshot.
Unknown IDs yield -32019. Emit `program.upload.status` for every subsequent
transition. Each snapshot contains `uploadId`, `robotId`, `state` and an
`error` only for negative terminal outcomes. A returned snapshot may repeat
a state. Notifications must follow the [allowed edges](upload-transitions.json).
Terminal states have no outgoing edges.

| State | Meaning |
| --- | --- |
| `awaitingConfirmation` | Reserved, waiting for the native user |
| `preparing` | Approved, preparing the transfer |
| `transferring` | Sending source bytes |
| `finalizing` | Irreversible boundary reached, waiting for complete file acceptance |
| `transferCompleted` | Complete file accepted by the robot. Execution still unknown |
| `restarting` | Requesting a restart if needed |
| `reconnecting` | Restoring the robot link after restart |
| `executionConfirmed` | Terminal. Positive evidence that this upload started |
| `executionUnverified` | Terminal. Transfer succeeded but execution could not be established |
| `cancelled` | Terminal. Stopped safely before commitment, error -32011 |
| `rejected` | Terminal. Native approval refused or expired, error -32009 |
| `failed` | Terminal. Transfer success cannot be established, error -32010 |

During transfer emit `program.upload.progress` on advancing acknowledged
offsets, allowing coalescing. Include `uploadId`, `totalBytes` equal to
the UTF-8 byte length of decoded source and monotonic `transferredBytes`
from zero through that total. Count unique source bytes once, excluding
framing, padding and retries. For empty input both values are zero. Neither
a full byte count nor a restart acknowledges file acceptance or execution.

## Cancellation and completion

`program.upload.cancel` takes `uploadId`. Serialize it against advancement
of the operation. In the first three states stop the work, prevent commit,
return the `cancelled` snapshot and emit that transition once. Repeating
a successful cancellation returns the same snapshot. Enter `finalizing`
**before** any action that can leave a complete file on the robot or
make cancellation unsafe. From then on, including after complete receipt,
reject cancellation with -32016 and continue reporting the actual outcome.
Other terminal outcomes also reject cancellation. There is no rollback
guarantee for partial writes or lost acknowledgements.

Loss or timeout before confirmed acceptance yields `failed`. Document any
uncertainty in the diagnostic. Once accepted always report
`transferCompleted` before restart, reconnection or execution outcomes.
Finish within 60 seconds of transfer completion. A failed restart, lost
link or lack of evidence yields `executionUnverified`, even if the program
may have run. It is valid to finish unverified immediately when no evidence
is possible. Confirm only from evidence bound to this run, such as a trusted
start acknowledgement for this upload or an optional fresh run-specific
marker. Generic console output, stale heartbeats and silence prove nothing.
No student heartbeat is required. Confirmation establishes only that
execution started. It gives no guarantee of continued execution or correctness. Late evidence never changes a terminal
outcome.
