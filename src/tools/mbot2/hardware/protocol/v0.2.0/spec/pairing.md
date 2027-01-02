# Computer-initiated pairing v1

[Payload schema](../schemas/broker/pairing-v1.json) ·
[WS payload](../examples/pairing-ws.json) · [WSS payload](../examples/pairing.json) ·
[Full exchange including renewal](../examples/scenarios/pairing.json)

1. The browser connects to the configured loopback listener on its computer
   or room terminal server. Apply the [transport rules](architecture.md).
2. The browser calls `session.create`. The broker returns the client binding
   and a pairing object containing its separately configured, iPad-reachable
   endpoint. Never copy the local listener, browser Host header or client
   address into that object.
3. The browser validates and renders exactly the broker's `pairing` object
   as UTF-8 JSON in the QR code. Preserve the endpoint verbatim on creation
   and renewal. Never add a transport field or include the enclosing result.
4. The iPad scans, validates and shows the endpoint and transport before
   connecting. Use exactly the advertised scheme, host and port. Keep a
   visible warning for WS while connected. Send the session ID and pairing
   token in `session.join`, never in a URL.
5. The broker binds both roles and informs the client. The client negotiates
   `bridge.hello` before robot calls. The iPad cannot initiate session creation.

For manual entry show the exact endpoint, session ID, single-use token and
validity in seconds beside the QR code on request. The iPad's manual v1
form reconstructs the same object with type `mbot2-pairing` and version 1.
Apply identical validation and join rules. A short room code alone cannot
select or authenticate the broker. Clear both displays on join, expiry
or renewal. Do not put a resume token in either display.

## Validation

Apply the [wire parsing rules](overview.md) and a 4,096-byte ceiling.
Require the exact schema, version and type. Reject unknown fields and
malformed or expired data. `expiresIn` is the validity in seconds at issue,
never a new lifetime starting at scan. Use it for display only. The
broker enforces the original expiry even on delayed or copied scans.

### Endpoint syntax

Check the original string before a URL parser can normalize it. The
[common schemas](../schemas/common/types.json) define `browserEndpoint`
for local configuration and `bridgeEndpoint` for pairing. Require lowercase
`ws://host:port` or `wss://host:port` with an explicit ASCII decimal port
1–65535 and no leading zeros. Reject user info, paths (even a trailing
slash), queries, fragments, escapes, whitespace and zone IDs.

- **Browser.** Allow only literal `localhost`, `127.0.0.1` or `[::1]`.
  Use loopback only, including for `localhost`. Never follow an advertised
  bridge endpoint from the browser.
- **Bridge.** Accept canonical four-octet decimal IPv4, bracketed IPv6 or
  dotted ASCII DNS names of at most 253 characters. Each label has 1–63
  letters, digits or hyphens, beginning and ending with a letter or digit.
  The last label starts with a letter. Reject numeric aliases, trailing
  dots, `localhost` and its subdomains (case-insensitive).

The schemas check lexical structure, port range, browser hosts and some
obvious forbidden bridge hosts. Every consumer MUST also strictly parse
IP literals, enforce DNS name length and final-label rules, and apply the
following bridge address policy to advertised literals. Schema success alone
cannot establish a valid IP address, trust, DNS results or the actual peer.

### Bridge destinations

Require a reachable unicast broker. Normalize IPv4-mapped IPv6 to IPv4 for
all checks and comparisons. For either scheme reject loopback, unspecified,
multicast, link-local, broadcast, `0.0.0.0/8`, `240.0.0.0/4` and `::/96`.
Reject scoped addresses. Check subnet-specific broadcast addresses where
the network prefix is known. Never advertise a wildcard bind address.

For **WS** additionally require an address in one of these ranges.

| Family | Permitted prefixes |
| --- | --- |
| [Private IPv4](https://www.rfc-editor.org/rfc/rfc1918.html#section-3) | `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` |
| [Unique local IPv6](https://www.rfc-editor.org/rfc/rfc4193.html#section-3.1) | `fc00::/7` |

Do not rely on a platform's generic private-address flag. Public Internet
destinations are forbidden for WS. WSS may use other approved unicast
destinations with [certificate verification](architecture.md).

1. The broker MUST validate its configured advertisement, including DNS
   answers, before issuing or renewing pairing data. The browser checks
   syntax and literals without connecting to the advertised host.
2. On each connection, including resume, the bridge MUST check the endpoint
   against approved school/home destinations or obtain explicit informed
   approval. Approval cannot waive address restrictions. Resolve names
   afresh, including `.local`. Reject failed or empty resolution and any
   answer set containing a disallowed address, even alongside valid ones.
3. Connect only to a checked address and the advertised port. Before sending
   credentials verify the actual socket peer IP belongs to that set (or
   matches the literal) and its port matches. Fail closed if verification
   is unavailable or fails. Prevent unchecked re-resolution or redirects.
   Preserve the advertised host for the WebSocket handshake and TLS identity.

See [endpoint cases](../examples/endpoints.json) and
[simulated connections](../examples/connections.json).

## Credentials

Generate independent random session identifiers and bearer credentials
with a cryptographically secure generator. Use at least 128 random bits
per secret encoded as unpadded base64url. Scope pairing tokens to a session,
broker and bridge join. Expire within 120 seconds or at session expiry,
whichever comes first. Spend once, including in simultaneous join races.
Invalidate old tokens immediately on renewal. Use fresh independent resume
tokens scoped to the session and role. Rotate on every successful resume
and revoke on leave or termination. Keep tokens out of logs, URLs and
analytics. Protect stored credentials, compare secrets safely and rate-limit
failed attempts and session creation without treating shared IPs as identity.
See [broker rules](broker.md) and [trust boundaries](architecture.md).
