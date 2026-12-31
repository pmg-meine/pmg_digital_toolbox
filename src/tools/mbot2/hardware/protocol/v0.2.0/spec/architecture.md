# Participants and transports

A **client** initiates commands and presents results. A **bridge** owns the
physical connection, permissions, native confirmation and operation state.
A **broker** pairs participants and routes traffic. Only the bridge interacts
with the robot. A simulator can implement the same bridge contract.

```text
local     client  <-------- local adapter -------->  bridge  <-->  robot
remote    client  <-->  broker  <----------------->  bridge  <-->  robot
```

An adapter MUST provide ordered, reliable, bidirectional delivery of complete
messages within a live connection, signal loss and enforce size limits.
Frame boundaries, fragmentation, transport pings and physical robot packets
are outside this contract.
The embedded browser uses WebKit messaging with the native iPad bridge,
which controls the mBot2 over Bluetooth LE. Neither link needs a broker.
A remote adapter uses one WebSocket text message per JSON object.

In either topology the logical peers for `bridge.*`, `robot.*`, `program.*`
and `console.*` are the client and bridge. Only the remote topology uses
`session.*`. After pairing the broker forwards application messages without
adding a wrapper, replacing IDs or translating methods. See
[routing](broker.md) for response correlation and access control.

## Selecting a WebSocket transport

Configure each link independently. In explicitly trusted installations the
browser defaults to `ws://127.0.0.1:8765`. The bridge connects to a separately
configured LAN endpoint supplied by the broker, for example
`ws://192.168.1.23:8766`. Enabling LAN plaintext requires explicit trust in
that network. A private address alone cannot establish trust. WS needs no
certificates. Show each endpoint and clearly label each WS link
**Unencrypted** before connecting and while connected.

Both links MUST also support WSS. Use WSS on untrusted or shared networks.
Require normal TLS chain and hostname or IP verification against the
configured or advertised name, even on loopback. Use exactly the selected
scheme on every attempt. Reject redirects. A failed connection, including
a TLS failure, MUST NOT trigger automatic fallback from WSS to WS.

## Trust boundaries

- Bind a local channel to one trusted top-level application origin and a
  single bridge. Revoke it on navigation, origin change or teardown. Deny
  untrusted frames access to native controls.
- Bind the browser listener only to loopback. For WS and WSS, before
  accepting an upgrade require an exact Origin allowlist match (scheme,
  host and effective port) and an exact Host match to a configured loopback
  authority and port. Reject missing, malformed, opaque or disallowed
  values. All pages sharing an allowed origin share that trust. Keep the
  [native listener](broker.md) separate and require its credentials.
- The broker terminates both connections and can see source code
  and output. Trust and administer it accordingly. Never log source, console
  text, QR payloads or credentials. Authorize every message against the
  channel's bound role and session. Treat even paired input as untrusted.
- Enforce [wire limits](overview.md), rate limits, bounded queues and
  per-participant quotas before expensive work. Render text as inert data.
  Never execute supplied source in the broker or native application. The
  bridge MUST obtain [native confirmation](program.md) for each new upload
  and retain the upload ledger to prevent repeated transfers on retry.

**Plaintext risk.** Anyone able to intercept a WS link may read or alter
pairing and resume credentials, MicroPython source, console output and
robot commands. Session management provides neither transport
confidentiality nor integrity. Even a WSS link cannot protect data exposed
on the other link. Keep credentials and QR contents out of URLs, logs,
diagnostics and analytics on every transport.

Implementation guidance includes the OWASP [WebSocket security](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html)
and [session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
cheat sheets.
