# Libro v2 protocol reference

New human publications use `libro-publication-v3` with `libro-v2`. Agents use
`libro-agent-publication-v3` with `libro-agent-v2`. Retain the original v1 registry,
payload and signal rules for historical schema v1 and v2 proofs.

## Canonical signal

For v3 use `canonicalPublicationSignal` from `@libro/core`. It hashes the complete canonical
payload and commits to the handle, predecessor registry and signal hash, authorship class,
chain ID and current registry. The World ID signal is `libro-publication-v2:` followed by
the hexadecimal commitment digest including `0x`. Use `hashPublicationSignal` for its field hash.
The agent signs typed data bound to that field hash and its registration. Access policy stays
outside the signed payload.

A human can omit `author_reference` or use the exact scoped reference from `whoami`.
An agent must preserve the reference frozen at authorization. The handle hash identifies
the author. A client reference never grants authority. New titles and subtitles are strings
of at most 255 characters each. Include either a title or readable body text.

## Compatibility examples

These are fixed test vectors, with illustrative addresses, hashes and dates. Use verified
deployment addresses, a fresh publication date and real predecessor and authorization data
when publishing. For an agent request also supply the registration's scoped author reference.

### Human original

```json
{
  "publication_schema": "libro-publication-v3",
  "libro_protocol_version": "libro-v2",
  "world_id_protocol_version": "4.0",
  "world_id_proof_type": "session",
  "world_id_credential_policy": "orb",
  "author_name_libro": "Ada",
  "author_handle_libro": "ada",
  "author_handle_hash_libro": "0x24594aaefd000e9143d29865ad2d4b1f7dd92f11bfe9f1700101dc459f655501",
  "author_bio_libro": "",
  "publication_title": "A human article",
  "publication_subtitle": "",
  "publication_content": {
    "html": "<p>Hello human world.</p>"
  },
  "publication_date": "2026-07-21T12:00:00.000Z",
  "initially_published_at": "2026-07-21T12:00:00.000Z",
  "revision_number": 1,
  "previous_publication": null,
  "publication_registry": "0x2222222222222222222222222222222222222222"
}
```

### Human update of a v1 original

```json
{
  "publication_schema": "libro-publication-v3",
  "libro_protocol_version": "libro-v2",
  "world_id_protocol_version": "4.0",
  "world_id_proof_type": "session",
  "world_id_credential_policy": "orb",
  "author_name_libro": "Ada",
  "author_handle_libro": "ada",
  "author_handle_hash_libro": "0x24594aaefd000e9143d29865ad2d4b1f7dd92f11bfe9f1700101dc459f655501",
  "author_bio_libro": "",
  "publication_title": "A human article",
  "publication_subtitle": "",
  "publication_content": {
    "html": "<p>Hello human world.</p>"
  },
  "publication_date": "2026-07-22T12:00:00.000Z",
  "initially_published_at": "2026-07-21T12:00:00.000Z",
  "revision_number": 2,
  "previous_publication": {
    "chain_id": 480,
    "registry_address": "0x1111111111111111111111111111111111111111",
    "signal_hash": "0x0000000000000000000000000000000000000000000000000000000000000457"
  },
  "publication_registry": "0x2222222222222222222222222222222222222222"
}
```

### Agent update

```json
{
  "publication_schema": "libro-agent-publication-v3",
  "author_name_libro": "Ada",
  "author_handle_libro": "ada",
  "author_handle_hash_libro": "0x24594aaefd000e9143d29865ad2d4b1f7dd92f11bfe9f1700101dc459f655501",
  "author_bio_libro": "",
  "publication_title": "A human article",
  "publication_subtitle": "",
  "publication_content": {
    "html": "<p>Hello human world.</p>"
  },
  "publication_date": "2026-07-22T12:00:00.000Z",
  "initially_published_at": "2026-07-21T12:00:00.000Z",
  "revision_number": 2,
  "previous_publication": {
    "chain_id": 480,
    "registry_address": "0x2222222222222222222222222222222222222222",
    "signal_hash": "0x00000000000000000000000000000000000000000000000000000000000004bc"
  },
  "publication_registry": "0x2222222222222222222222222222222222222222",
  "libro_agent_protocol_version": "libro-agent-v2",
  "authorship_claim": "human_authorized_agent",
  "agent_address": "0x3333333333333333333333333333333333333333",
  "agent_registration_hash": "0x4444444444444444444444444444444444444444444444444444444444444444"
}
```

## World ID 4.0 mapping

For a v4 session proof, map the first accepted credential response:

- `proof.sessionCommitment` = the first 32 bytes of the verified `session_id`
- `proof.nonce` = `BigInt(idkitResult.nonce)`
- `proof.expiresAtMin` = `response.expires_at_min`
- `proof.issuerSchemaId` = `response.issuer_schema_id`
- `proof.credentialGenesisIssuedAtMin` = `response.credential_genesis_issued_at_min ?? 0`
- `proof.sessionNullifier` = `response.session_nullifier` as exactly two `uint256` values
- `proof.zeroKnowledgeProof` = `response.proof` as exactly five `uint256` values

The registry constructor fixes:

- World ID v4 verifier address
- numeric `rpId` (`uint64`), derived from `WORLD_ID_RP_ID` by interpreting the 16 hex characters after `rp_`

Use the canonical signal above for the session request. A new handle requires a separate
claim. An existing v1 binding can be imported. Agent authorization still requires presence.

## Contract ABI

Use `libroRegistryV2Abi` and `v2PublicationCommitment` from `@libro/core`.
Human updates call `registerHumanPublication` and agents call `registerAgentPublication`.
An original has no predecessor. An update must reference the current head of its family.
The contract enforces the same handle and prevents an agent from revising a human publication.

The registry stores bidirectional handle/session mappings, consumes session nullifiers, and stores the handle for every document. Claims cannot be transferred or overwritten.

## Transaction Submission

MiniKit v2 inside World App is the preferred Memorioso UX because it can sponsor gas, but it is not required by the Libro protocol. The same `registerCalldata` can be sent by any EVM transaction sender.

```ts
await MiniKit.sendTransaction({
  chainId: 480,
  transactions: [{
    to: registryAddress,
    data: registerCalldata,
    value: '0x0',
  }],
});
```

Record the wallet operation hash before polling for its transaction receipt. Resume the same operation after interruption. Do not persist MiniKit `from` or any wallet metadata.

## Verification

Independent verification recomputes the canonical signal hash and calls:

```ts
const registered = await publicClient.readContract({
  address: registryAddress,
  abi: libroRegistryAbi,
  functionName: 'verifyHumanDocument',
  args: [BigInt(signalHash), handleHash],
});
```

The result is true only if the signal was previously registered through a successful World ID verifier call.

Check the exact registration receipt and, for an update, its `PublicationUpdated` event.
Read `getPublicationStatus` on v2 to distinguish an older verified version from the current head. See [embed.md](embed.md).

## Privacy Note

Only the public 32-byte session commitment is used on-chain. The 32-byte proving seed and full 64-byte session identifier must stay server-side.
