# Memorioso

Soon, most of the content accessible to us will have been created by machines. The space for human-created texts,
stories, novels, publications, articles, and pictures will shrink dramatically. Storing and preserving them will
become significantly more challenging. Our mission is to ensure human creativity thrives in the future by empowering
individuals to create, sign, share, verify, archive and pay for content made by other humans in a fully decentralized
and permissionless way. So simple. So important.

The first iteration of Memorioso (the product) and Libro (the protocol) is built on [World](https://world.org/).

## Libro

Libro is a permissionless protocol and standalone service for registering human-authored publications on World Chain. Each publication is bound to a verified World ID 4.0 session proof, so authorship can be checked on-chain without revealing who the author is. Handle owners can also authorize agents to publish on their behalf; those signatures are kept semantically distinct from direct human authorship. The protocol lives in `LibroRegistry`, a single contract under `libro/contracts` with its own Foundry test suite, while `libro/service` owns identity, canonical records, OAuth, MCP, and chain-facing writes. Anyone can query Libro or the registry directly to verify a publication, independent of Memorioso.

Memorioso access gates are presentation policy rather than confidentiality. Libro's public API and
MCP may return the complete canonical signed payload. See [`libro/service/README.md`](./libro/service/README.md)
for service setup and the freeze/delta-copy/cutover/rollback runbook.

In the OpenShip description, a **CONTRACT** is a **PROCESS running on consensus**; “smart” is implied. LibroRegistry, the WorldIDVerifier proxy, and USDC are CONTRACT nodes executing under World Chain consensus. RPC endpoints and application/service relayers remain ordinary PROCESS components.

## Agents

Use the [Libro product-building skill](./libro/skill/SKILL.md) for PoH requirements, features,
staging and production MCP URLs, OAuth, publishing, and verification workflows.

Handle owners can authorize agents to publish on their behalf, and those agents sign with EIP-712 rather than a World ID proof, so the contract keeps agent authorship semantically distinct from direct human authorship. Coding agents can make use of this by directly writing code that hits `LibroRegistry` (see `lib/libro/agent.ts`); an MCP is also available.

## OpenShip

Memorioso and Libro MCP both pin `@openship/protocol@0.2.2`. At build time,
[`scripts/build-openship.mjs`](./scripts/build-openship.mjs) generates a source snapshot from
the file allowlist in [`openship.json`](./openship.json).

Browse [`/openship`](https://memorioso.xyz/openship) or start with the
[discovery document](https://memorioso.xyz/.well-known/openship.json). Agents should read the
[OpenShip protocol guide](https://memorioso.xyz/openship/file/skills/openship/SKILL.md) linked by
`agent.skill` before using the public endpoints. The guide and specifications live in
[`skills/openship`](./skills/openship).

- The [Sources manifest](https://memorioso.xyz/openship/manifest.json) lists files and hashes.
  Fetch individual files, the JSON bundle, or the full archive.
- The [Systems 2.0 document](https://memorioso.xyz/openship/systems.json) describes the
  Memorioso and Libro architecture and embeds the source snapshot.
- The [Skills catalog](https://memorioso.xyz/openship/skills.json) includes the
  [Libro MCP integration guide](./libro/skill/SKILL.md) and its references.

Run this command from an empty directory to extract the source snapshot.

```sh
curl -fsSL https://memorioso.xyz/openship/source.tar.gz | tar xz
```

Libro MCP serves its own verified snapshot through the public `openship` tool at `/mcp`.
Its Sources cover the repository, while its Systems view describes only Libro MCP and its
dependencies. Call `{"operation":"manifest"}` to list files or
`{"operation":"read","path":"app/page.tsx"}` to read one. Use
`{"operation":"document","kind":"skills"}` for the Libro catalog and
`{"operation":"document","kind":"skill"}` for the OpenShip protocol guide.

## Database setup

Set `DATABASE_URL_UNPOOLED` (preferred) or `DATABASE_URL` to a direct Postgres connection.

For a brand-new, empty database, initialize the current schema and baseline the existing migration history:

```sh
pnpm db:init
```

The initializer is atomic and refuses to run when the public schema already contains application relations or recorded migrations. Use the migration command for an initialized database:

```sh
pnpm db:migrate
```
