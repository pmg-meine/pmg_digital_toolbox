# Console monitoring

[Definitions](../schemas/console/api.json) · [Monitoring a running program](../examples/scenarios/monitor.json)

With the console feature, send `console.subscribe` with the connected
`robotId`. The bridge returns a fresh `subscriptionId` and delivers future
output continuously. No upload, restart, source text or heartbeat is needed.
Allow one subscription per connection in this version. Reject a second
with -32018. Send `console.unsubscribe` with that ID for an empty success.
Emit no output after that response. Reject unknown IDs with -32019.

`console.output` carries the ID, nonempty `text`, optional `stream`
(`stdout` or `stderr`, omitted for mixed/unknown output) and `droppedBytes`.
Deliver chunks in observation order. Decode UTF-8 incrementally across
physical reads and substitute U+FFFD for malformed input. Never split a
Unicode scalar between messages. Preserve line endings. A chunk may span
lines or end mid-line. Consumers keep independent partial lines per stream.

Limit pending decoded text to 65,536 UTF-8 bytes per subscription and each
chunk to 4,096 bytes, further reduced to fit the serialized message cap.
Drop oldest complete scalars on overflow. Report the UTF-8 byte count
discarded across streams since the previous delivery (or subscription)
in the next chunk, saturating at 2,147,483,647. Zero means no known loss.
Reset line assembly on reported loss or disconnection. Unobserved device
output during an outage cannot be counted. Never promise gapless delivery.

Pause on automatic robot reconnect and resume the same subscription only
after success. End it on final link loss, unsubscribe or participant loss.
After session resume subscribe anew. Future telemetry should use separate
negotiated methods and subscription IDs so arbitrary text remains printable.
