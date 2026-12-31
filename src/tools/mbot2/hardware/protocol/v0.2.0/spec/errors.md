# Errors

The [error object](../schemas/common/error.json) contains an integer
`code` and a short nonempty diagnostic `message`. The numeric code is the
stable machine identifier. Clients localize by code. Do not parse messages,
echo secrets or expose stack traces. This profile omits JSON-RPC error data.

| Code | Meaning and handling |
| --- | --- |
| -32700 | Parse error. Discard malformed input |
| -32600 | Invalid request or unsupported batch |
| -32601 | Method unknown in this version |
| -32602 | Invalid parameters, including conflicting upload ID reuse |
| -32603 | Internal error. Reconcile state before retrying |
| -32001 | No common protocol version. Stop negotiation |
| -32002 | Unsupported capability or unavailable negotiated language |
| -32003 | Bluetooth unavailable. Wait for readiness |
| -32004 | Permission denied. Native action needed |
| -32005 | Robot unavailable or unknown discovery ID |
| -32006 | Robot slot already connected or reserved |
| -32007 | Robot disconnected or wrong active target |
| -32008 | Another upload is running |
| -32009 | Upload rejected by native user |
| -32010 | Upload failed before transfer could be confirmed |
| -32011 | Upload cancelled |
| -32012 | Invalid, spent or expired pairing credential |
| -32013 | Session expired or terminated |
| -32014 | Unauthorized participant, role or resume credential |
| -32015 | Connection timeout |
| -32016 | Too late to cancel safely |
| -32017 | Message, rate, queue or resource limit exceeded |
| -32018 | Invalid state, including control before hello |
| -32019 | Unknown operation or subscription ID |
| -32020 | Paired peer offline or missing |

Before acceptance use an RPC error. After acceptance report a connection
failure via `robot.connectionFailed` with the applicable error, or report
the terminal upload state with its matching error. A status query returning
a failed operation still succeeds. Never send a second response for the
original request. For unauthenticated callers prefer a uniform credential
error over disclosing whether a guessed session exists.
