# Wire profile

MUST, SHOULD and MAY express requirements, recommendations and options.
This is a restricted [JSON-RPC 2.0](https://www.jsonrpc.org/specification)
profile using [JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12).
The schemas define message shapes. The specification additionally governs
roles, byte lengths, timing, correlation and state transitions.

The same JSON-RPC objects, limits, authorization and lifecycle apply over
WS and WSS. Select the [transport](architecture.md) before negotiation.
Only the endpoint URL carries the scheme. Apply [pairing validation](pairing.md)
to standalone QR/manual data and to pairing objects in broker results.

## One object per message

Send UTF-8 JSON without a BOM. Reject malformed encoding, duplicate object
keys, unpaired surrogates, non-finite numbers, nesting deeper than 16
containers and batches (including empty arrays). Reject a batch as one
invalid request. No positional arguments, implicit parameters, one-way
commands or server-initiated requests are supported.

| Kind | Exact members besides `"jsonrpc": "2.0"` |
| --- | --- |
| Request | `id`, `method`, `params` |
| Success | Same `id`, object `result`, including `{}` for an acknowledgement |
| Error | Same `id`, [error object](errors.md) in `error` |
| Notification | `method`, `params` only. Never reply |

Names are case-sensitive. Methods use dot-separated lower camel case
segments. The first segment identifies the API. Parameters are named
object members, even when empty. Only documented events may omit the ID.
Emit exactly one success or error for a request while the channel is live.
Use `id: null` only for parse or invalid request errors when the request ID
cannot be established. Discard invalid or unsolicited responses and
notifications without replying or acting. Fail the affected pending call
locally if correlation is possible. Never send an error in reply to an error.

Senders MUST use only defined fields. Reject unknown envelope fields with
-32600, unknown methods with -32601 and unknown or malformed parameters
with -32602. Ignore unknown notifications. A known feature absent from
negotiation yields -32002. Extra feature names in capability lists are
safe to ignore. New fields require a mutually supported schema release.

## Correlation and limits

Request and resource IDs are opaque ASCII strings of 1–128 letters, digits,
underscores or hyphens. Compare exactly. Use fresh request IDs across all
destinations for the lifetime of a participant's logical channel, including
resume. Responses may arrive out of order. Track each pending ID with its
method and expected peer. A duplicate request ID is a protocol violation.
Drop it without re-executing or overwriting the original correlation.
Use a fresh request ID for a retry and preserve the [upload ID](program.md).

The issuer of a resource ID MUST keep it unique within the owning session
(or local channel) for its lifetime. IDs do not authorize access. An operation
may outlive its request. Return acceptance and the operation ID before any
event for that operation. Serialize events in state order. Use status calls
to reconcile missed events. See [lifecycle](lifecycle.md) for deadlines.

Count bytes of the complete serialized UTF-8 object before transport
compression. The hard limit is 1,048,576 bytes. All session control and
bootstrap messages through the hello response MUST fit 4,096 bytes. Application
traffic after hello uses the [negotiated minimum](bridge.md). Check limits
before buffering, including after decompression. Reject an oversized call
with -32017 if safely correlated, otherwise terminate the channel. Reject
new work above 32 outstanding requests per participant with -32017.
Bound outgoing queues and stop a slow channel before memory is exhausted.
Only console data may be dropped on a live channel, with accounting.

## Schema dispatch

Register the schema files by their versioned identifiers and resolve relative
references from each document's `$id`. These identifiers need no HTTP server.
[message.json](../schemas/message.json) checks exact request and event
shapes, errors and the union of possible successes. Each API file is a
library of `$defs`. Select `<method>.params` for the parameter object and
**also** validate a success's `result` against `<method>.result` for the
pending request. For example, a scan start response uses
[robot/api.json](../schemas/robot/api.json) at
`#/$defs/robot.scan.start.result`. A generic success such as `{}` cannot
complete that call. Session definitions live in the broker directory.
