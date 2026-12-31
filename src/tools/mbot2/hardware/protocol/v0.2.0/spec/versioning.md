# Versioning and interoperability

Protocol releases follow [Semantic Versioning](https://semver.org/).
The wire identifier for this bundle is `0.2.0`. Use three decimal
components without leading zeroes, prerelease labels or build metadata on
the wire. JSON-RPC's `2.0`, QR payload version 1 and component build
versions are separate identifiers.

Publish corrections as patches, additive features as minors and breaking
changes as majors after 1.0. Before 1.0 a minor can break compatibility.
Treat every advertised version as an explicit promise to implement that
exact contract. Never infer compatibility from a range or a shared major.
A newer participant can support older bundles side by side.

The bootstrap offer format stays readable across releases. Send a nonempty
list of distinct versions. Select the greatest common version by numeric
major, minor, then patch. A 0.2.0-only implementation selects 0.2.0 if
present. If none match, return -32001, allocate no resources and accept no
application work. Reject an unoffered selection and end the channel. See the
[incompatible exchange](../examples/scenarios/incompatible.json).

For remote use the broker selects a session API version on create. Join and
resume MUST offer that pinned version. The broker supports transparent
routing of the application versions it advertises. Restrict the remote
hello offer to the pinned version in this release. The bridge must also
support it. A failed hello permits session cleanup but no robot traffic.
Local peers negotiate directly. Enable optional features only when
advertised. A deployment can upgrade one participant at a time by retaining
the previous version until every peer supports the next one.

## Upgrading from 0.1.0

Support for trusted local WS is an additive transport feature, so this is
a minor release. Pairing payload v1 retains its fields and existing WSS
payloads remain valid. RPC methods, session semantics, robot commands,
upload and console behavior are unchanged. The versioned schema IDs and
selected session and hello versions advance together.

A 0.1.0 consumer may reject a WS payload before negotiation. Use WS only
with upgraded participants. For a mixed rollout keep both links on WSS
and retain the 0.1.0 bundle for sessions negotiated at 0.1.0. Offer that
version only when the complete older contract is supported. A 0.2.0-only
peer cannot negotiate with a 0.1.0-only peer, even on WSS. Never change
the transport to resolve a version mismatch.

## Pinning and model generation

Pin protocol `0.2.0` (release tag `v0.2.0` once published) and record its
immutable commit in the consumer lockfile or submodule.
Vendor the matching specification, schemas and fixtures together.
Never track a moving branch for validation. Run
consumer decoders and encoders against the pinned examples before upgrading.

Generate per-method parameter and result types from selected definitions.
Resolve local references first. A dispatcher still needs the method, request
map and lifecycle. Do not generate a single ambiguous union of all successes.
Keep the original schemas for runtime validation.

A 0.1.0 [quicktype](https://github.com/glideapps/quicktype) 23.2.6 experiment
used that release's pairing schema with its two common references
inlined. The numeric `const` for version caused generation
to fail for all three targets. In a disposable generator input only, replacing
that constraint with `{"type":"integer"}` produced declarations using
`quicktype --src-lang schema pairing.json --top-level Pairing --just-types --lang swift`
and likewise for `typescript` and `python`. The wire validator MUST still
enforce version 1. The experiment covered declaration generation only.
Compilation and SDK round trips remain unverified.

| Target | Integration checks |
| --- | --- |
| Swift | Check Codable key mappings such as `sessionID` ↔ `sessionId`, enum raw values and absent versus null fields |
| TypeScript | Narrow by method and validate unknown JSON at runtime. Types alone cannot check byte lengths |
| Python | Map snake case attributes to exact wire keys and disable coercion of numeric IDs |

Review generated code for closed objects, conditional error requirements
and Unicode handling. No generated sources, SDK or registry dependency is
part of the protocol.
