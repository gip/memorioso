import { beforeAll, afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import { createHash, randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { hashLibroHandle, libroRegistryV2Abi, v2PublicationCommitment, type LibroPublicationV3Payload } from '@libro/core'
import { decodeFunctionData } from 'viem'

const test = vi.hoisted(() => {
  const url = process.env.LIBRO_TEST_DATABASE_URL
  const schema = `p1_service_${process.pid}`
  if (url) {
    const scoped = new URL(url)
    scoped.searchParams.set('options', `-c search_path=${schema},public`)
    process.env.DATABASE_URL = scoped.toString()
  }
  return { url, schema, identity: '', verifyHuman: vi.fn(), verifyAgent: vi.fn(), verifyRevoke: vi.fn(), relay: vi.fn(), wait: vi.fn() }
})
vi.mock('./session', async (original) => ({ ...await original<object>(), browserIdentityId: async () => test.identity }))
vi.mock('./chain', async (original) => ({ ...await original<object>(),
  verifyHandleClaim: async () => true, verifyHumanRegistration: test.verifyHuman, verifyAgentRegistration: test.verifyAgent, verifyAgentRevocation: test.verifyRevoke,
  relayRegistration: test.relay, waitForRegistration: test.wait,
}))
vi.mock('./handle-claims', async original => ({ ...await original<object>(), signingHandleClaim: async () => null }))
import { pool } from './db'
import { cleanupAbandonedChallenges, createHumanChallenge, getSigningChallenge, publicationStatus } from './human-publications'
import { finalizeSigning, prepareSigning, signingContext, recordWalletSubmission, relaySigning } from './human-signing'
import { createHandleClaimChallenge, handleClaimContext, prepareHandleSigning, recordHandleSubmission, relayHandleSigning, finalizeHandleSigning } from './handle-claims'
import { createAgentRegistrationChallenge, agentSigningContext, prepareAgentSigning, recordAgentSubmission, relayAgentSigning, finalizeAgentSigning } from './agent-registrations'
import { revokeAgent } from './agent-revocation'
import { authenticateBearer, assertPrincipalScope, exchangeAuthorizationCode, issueAuthorizationCode, type OAuthPrincipal } from './oauth'
import { POST as mcp } from '../app/mcp/route'
import { verifyIdentity } from './world-id'
import { execute as loginContext } from './mcp/identity_context'
import { getPublication, listPublications } from './publications'
import { publicationManifest } from './imports'

const hash = (byte: string) => `0x${byte.repeat(64)}` as `0x${string}`
const sessionId = `session_${'1'.repeat(64)}${'2'.repeat(64)}`
let principal: OAuthPrincipal
let admin: Pool

// Opt-in: uses an isolated schema in the explicitly supplied test database; never the app database.
describe.skipIf(!test.url)('Libro cutover with Postgres', () => {
  beforeAll(async () => {
    admin = new Pool({ connectionString: test.url })
    await admin.query(`CREATE SCHEMA ${test.schema}`)
    await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'))
    process.env.LIBRO_SERVICE_WRITES_ENABLED = '1'
    process.env.LIBRO_SERVICE_URL = 'https://libro.test'
    process.env.NEXT_PUBLIC_APP_URL = 'https://memorioso.test'
    process.env.LIBRO_MCP_STATE_SECRET = 'test-mcp-secret-at-least-thirty-two-bytes'
    process.env.LIBRO_SIGNING_CAPABILITY_SECRET = 'test-signing-secret-at-least-thirty-two-bytes'
    process.env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS = `0x${'1'.repeat(40)}`
    process.env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS = `0x${'2'.repeat(40)}`
    process.env.LIBRO_WEBHOOK_DESTINATIONS = '[]'
    process.env.NEXT_PUBLIC_WORLD_ID_APP_ID = `app_${'1'.repeat(32)}`
    process.env.WORLD_ID_RP_ID = 'rp_0000000000000001'
    process.env.WORLD_ID_RP_SIGNING_KEY = hash('1')
    process.env.NEXT_PUBLIC_WORLD_ID_ENVIRONMENT = 'production'
  })
  afterAll(async () => {
    await pool.end()
    await admin.query(`DROP SCHEMA ${test.schema} CASCADE`)
    await admin.end()
    vi.unstubAllGlobals()
  })
  beforeEach(async () => {
    const tables = await pool.query('SELECT tablename FROM pg_tables WHERE schemaname = $1', [test.schema])
    await pool.query(`TRUNCATE ${tables.rows.map((row) => `"${test.schema}"."${row.tablename}"`).join(',')} CASCADE`)
    test.relay.mockReset().mockResolvedValue(hash('a'))
    test.wait.mockReset().mockResolvedValue(undefined)
    test.verifyHuman.mockResolvedValue(true)
    test.verifyAgent.mockResolvedValue(true)
    test.verifyRevoke.mockResolvedValue(true)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true })))
    test.identity = randomUUID()
    await pool.query(`INSERT INTO libro_identities (id, world_id_session_id, session_commitment, credential_identifier)
      VALUES ($1,$2,$3,'proof_of_human')`, [test.identity, sessionId, hash('1')])
    await pool.query("INSERT INTO libro_authors (id, identity_id, name, handle) VALUES ($1,$1,'Ada','ada')", [test.identity])
    await pool.query(`INSERT INTO libro_oauth_clients (id, client_type, redirect_uris, resource)
      VALUES ('client','public',ARRAY['https://client.test/callback'],'https://libro.test/mcp')`)
    principal = { identityId: test.identity, authorId: test.identity, name: 'Ada', handle: 'ada', bio: '',
      sessionCommitment: hash('1'), clientId: 'client', resource: 'https://libro.test/mcp',
      scope: ['profile', 'publish', 'register_agent', 'revoke_agent'], authorNamespace: null, verifiedAt: new Date().toISOString() }
  })

  it('serves historical records without granting identity or Libro verification', async () => {
    const id = randomUUID()
    const signal = { author_id_libro: id, author_name_libro: 'Historical author', author_bio_libro: '',
      publication_date: '2024-01-01T12:00:00.000Z', publication_title: 'Historical title',
      publication_subtitle: '', publication_content: { html: '<p>Original prose</p>' } }
    const proof = { proof: '0x12', merkle_root: '0x34', nullifier_hash: '0x56', verification_level: 'orb' }
    await pool.query("INSERT INTO libro_authors (id,name,handle) VALUES ($1,'Historical author','historical')", [id])
    const row = await pool.query(`INSERT INTO libro_publications
      (author_id,signal_hash,authorship_class,signal,proof,version,title,date,legacy_proof)
      VALUES ($1,$2,'human',$3,$4,'1','Historical title','2024-01-01',TRUE) RETURNING id`, [id,hash('3'),signal,proof])
    const publication = await getPublication(String(row.rows[0].id))
    expect(publication).toMatchObject({ signal, proof, identityId: null, legacyProof: true })
    expect((await listPublications({ limit: 10, offset: 0 }))[0]).toMatchObject({ legacyProof: true, title: 'Historical title' })
    expect((await pool.query('SELECT feed_excerpt FROM libro_publications WHERE id = $1', [row.rows[0].id])).rows[0].feed_excerpt).toBe('Original prose')
    expect((await getPublication(String(row.rows[0].id)))!.signal).toEqual(signal)
    expect(() => publicationManifest(publication!)).toThrow('legacy World ID proof')
    await expect(loginContext({ purpose: 'login', handle: 'historical' }, new Request('https://libro.test/mcp'))).rejects.toMatchObject({ status: 401, code: 'IDENTITY_NOT_FOUND' })
  })

  it('clears a derived excerpt when the copy procedure updates canonical content', async () => {
    const id = randomUUID()
    const signal = { author_id_libro: id, author_name_libro: 'Historical author', author_bio_libro: '',
      publication_date: '2024-01-01T12:00:00.000Z', publication_title: 'Historical title',
      publication_subtitle: '', publication_content: { html: '<p>Original prose</p>' } }
    const proof = { proof: '0x12', merkle_root: '0x34', nullifier_hash: '0x56', verification_level: 'orb' }
    const inserted = await pool.query(`INSERT INTO libro_publications
      (author_id,signal_hash,authorship_class,signal,proof,version,title,date,legacy_proof,feed_excerpt)
      VALUES ($1,$2,'human',$3,$4,'1','Historical title','2024-01-01',TRUE,'Original prose') RETURNING id`, [id,hash('3'),signal,proof])
    const changed = { ...signal, publication_content: { html: '<p>Copied &amp; updated.</p>' } }
    await pool.query('UPDATE libro_publications SET signal = $2 WHERE id = $1', [inserted.rows[0].id, changed])
    expect((await pool.query('SELECT feed_excerpt FROM libro_publications')).rows[0].feed_excerpt).toBeNull()
    expect((await listPublications({ limit: 10, offset: 0 }))[0].excerpt).toBe('Copied & updated.')
    expect(await getPublication(String(inserted.rows[0].id))).toMatchObject({ signal: changed, proof })
  })

  it('lists the finalized head and history across clients without any chain requests', async () => {
    const root = (await pool.query(`INSERT INTO libro_publications
      (author_id,identity_id,origin_client_id,signal_hash,authorship_class,signal,proof,version,title,date)
      VALUES ($1,$1,'client',$2,'human','{}','{}','libro-v1','First',now()) RETURNING id`, [test.identity, hash('1')])).rows[0].id
    const head = (await pool.query(`INSERT INTO libro_publications
      (author_id,identity_id,origin_client_id,signal_hash,authorship_class,signal,proof,version,title,date,
       root_publication_id,previous_publication_id,revision_number)
      VALUES ($1,$1,'other',$2,'human','{}',$3,'libro-v2','Updated',now(),$4,$4,2) RETURNING id`,
      [test.identity, hash('2'), { libro_registration: { registry_address: process.env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS } }, root])).rows[0].id
    const input = { limit: 10, offset: 0, originClientId: 'client' }
    expect((await listPublications(input)).map(item => item.id)).toEqual([head])
    const versions = await listPublications({ ...input, includeVersions: true })
    expect(versions.map(item => item.id)).toEqual([head, root])
    for (const item of versions) expect(item.revision).toMatchObject({ rootPublicationId: root, latestPublicationId: head, statusAvailable: false })
    const older = await listPublications({ ...input, includeVersions: true, publicationIds: [root] })
    expect(older.map(item => item.id)).toEqual([root])
    expect(older[0].revision?.latestPublicationId).toBe(head)
    expect(fetch).not.toHaveBeenCalled()
  })

  async function challenge() {
    const date = new Date().toISOString()
    const publication: LibroPublicationV3Payload = { publication_schema: 'libro-publication-v3', libro_protocol_version: 'libro-v2', publication_registry: `0x${'2'.repeat(40)}`, previous_publication:null, initially_published_at:date, revision_number:1,
      world_id_protocol_version: '4.0', world_id_proof_type: 'session', world_id_credential_policy: 'orb',
      author_reference: {namespace: principal.authorNamespace || 'https://libro.test',id: test.identity}, author_name_libro: 'Ada', author_handle_libro: 'ada', author_handle_hash_libro: hashLibroHandle('ada'),
      author_bio_libro: '', publication_date: date, publication_title: randomUUID(), publication_subtitle: '',
      publication_content: { html: '<p>Human writing.</p>' } }
    const value = await createHumanChallenge({ principal, publication })
    const capability = new URL(value.signingUrl).pathname.split('/').pop()!
    const row = (await pool.query('SELECT * FROM libro_publish_challenges WHERE id = $1', [value.challengeId])).rows[0]
    await pool.query(`INSERT INTO libro_rp_contexts (nonce,purpose,identity_id,object_id,expected_signal_hash,expected_session_commitment,expires_at)
      VALUES ($1,'publish',$2,$3,$4,$5,CURRENT_TIMESTAMP + INTERVAL '5 minutes')`, [row.nonce,test.identity,row.id,row.signal_hash,hash('1')])
    const proof = { protocol_version: '4.0', nonce: row.nonce, environment: 'production', session_id: sessionId,
      responses: [{ identifier: 'proof_of_human', proof: ['1','2','3','4','5'], session_nullifier: ['10','11'],
        expires_at_min: 999999999, issuer_schema_id: 1, signal_hash: row.signal_hash }] }
    return { value, capability, proof, publication }
  }

  it('sponsors a verified publication without a separate sponsorship proof and reuses its transaction', async () => {
    const item = await challenge()
    const prepared = await prepareSigning(item.capability, item.proof)
    expect((await pool.query('SELECT * FROM libro_sponsorship_bindings')).rows).toHaveLength(0)
    expect(await relaySigning(item.capability, prepared.registrationId)).toEqual({ transactionHash: hash('a') })
    await relaySigning(item.capability, prepared.registrationId)
    expect(test.relay).toHaveBeenCalledTimes(1)
    test.identity = randomUUID()
    await expect(relaySigning(item.capability, prepared.registrationId)).rejects.toMatchObject({ code: 'IDENTITY_MISMATCH' })
  })

  it('does not relay a publication with a pending World wallet operation', async () => {
    const item = await challenge()
    const prepared = await prepareSigning(item.capability, item.proof)
    await recordWalletSubmission(item.capability, prepared.registrationId, hash('b'))
    await expect(relaySigning(item.capability, prepared.registrationId)).rejects.toMatchObject({ code: 'SUBMISSION_CONFLICT' })
    expect(test.relay).not.toHaveBeenCalled()
  })

  it('records the v2 handle binding and prepares distinct publication commitments without claiming again', async () => {
    const legacy = `INSERT INTO libro_handle_claims
      (identity_id,handle,handle_hash,session_commitment,transaction_hash,finalized_at)
      VALUES ($1,'ada',$2,$3,$4,now()) ON CONFLICT (identity_id) DO NOTHING`
    const values = [test.identity, hashLibroHandle('ada'), hash('1'), hash('9')]
    await pool.query(legacy, values)
    expect((await pool.query(legacy, values)).rowCount).toBe(0)
    const first = await challenge()
    const prepared = await prepareSigning(first.capability, first.proof)
    await finalizeSigning(first.capability, { registrationId: prepared.registrationId, submissionMethod: 'world_wallet', transactionHash: hash('a') })
    const claims = (await pool.query('SELECT * FROM libro_registry_handle_claims')).rows
    expect(claims).toHaveLength(1)
    expect(claims[0]).toMatchObject({ identity_id: test.identity, handle_hash: hashLibroHandle('ada'),
      session_commitment: hash('1'), registry_address: first.publication.publication_registry, transaction_hash: hash('a') })
    const second = await challenge()
    const next = await prepareSigning(second.capability, second.proof)
    expect(second.value.signalHash).not.toBe(first.value.signalHash)
    expect(next.registrationId).not.toBe(prepared.registrationId)
    for (const [item, operation] of [[first, prepared], [second, next]] as const) {
      const call = operation.transaction.transactions[0]
      expect(call.to).toBe(item.publication.publication_registry)
      const decoded = decodeFunctionData({ abi: libroRegistryV2Abi, data: call.data })
      expect(decoded.functionName).toBe('registerHumanPublication')
      expect(decoded.args).toEqual([hashLibroHandle('ada'), v2PublicationCommitment(item.publication),
        expect.objectContaining({ nonce: BigInt(item.proof.nonce), sessionCommitment: BigInt(hash('1')) })])
    }
    await finalizeSigning(second.capability, { registrationId: next.registrationId, submissionMethod: 'world_wallet', transactionHash: hash('b') })
    expect((await pool.query('SELECT * FROM libro_registry_handle_claims')).rows).toEqual(claims)
  })

  it('recovers a prepared expired challenge and retries a consumed finalization idempotently', async () => {
    const item = await challenge()
    const prepared = await prepareSigning(item.capability, item.proof)
    await recordWalletSubmission(item.capability, prepared.registrationId, hash('b'))
    await pool.query("UPDATE libro_publish_challenges SET expires_at = CURRENT_TIMESTAMP - INTERVAL '1 hour'")
    await challenge()
    await pool.query("UPDATE libro_publish_challenges SET expires_at = CURRENT_TIMESTAMP - INTERVAL '2 days'")
    await cleanupAbandonedChallenges()
    expect((await pool.query('SELECT id FROM libro_publish_challenges')).rows).toEqual([{ id: item.value.challengeId }])
    expect(await publicationStatus({ principal, challengeId: item.value.challengeId }))
      .toMatchObject({ state: 'prepared', signingUrl: item.value.signingUrl })
    const resume = await signingContext(new Request('https://libro.test'), item.capability)
    const saved = { registrationId: prepared.registrationId, userOpHash: hash('b'), submissionMethod: 'world_wallet' }
    expect(resume).toMatchObject({ prepared: saved })
    expect(await prepareSigning(item.capability, item.proof)).toMatchObject(saved)
    const input = { registrationId: prepared.registrationId, submissionMethod: 'world_wallet' as const, transactionHash: hash('c') }
    const first = await finalizeSigning(item.capability, input)
    expect(await finalizeSigning(item.capability, input)).toEqual(first)
    expect((await pool.query('SELECT * FROM libro_publications')).rows).toHaveLength(1)
    expect((await pool.query('SELECT feed_excerpt FROM libro_publications')).rows[0].feed_excerpt).toBe('Human writing.')
    const events = (await pool.query('SELECT * FROM libro_service_events')).rows
    expect(events).toHaveLength(1)
    expect(await publicationStatus({ principal, challengeId: item.value.challengeId }))
      .toMatchObject({ state: 'finalized', event: { id: events[0].id, data: events[0].payload } })
  })

  it('rejects unprepared expired challenges and recovery by another identity', async () => {
    const item = await challenge()
    test.identity = randomUUID()
    await expect(signingContext(new Request('https://libro.test'), item.capability)).rejects.toMatchObject({ code: 'IDENTITY_MISMATCH' })
    await pool.query("UPDATE libro_publish_challenges SET expires_at = CURRENT_TIMESTAMP - INTERVAL '1 hour'")
    await expect(getSigningChallenge(item.capability)).rejects.toMatchObject({ code: 'INVALID_CAPABILITY' })
  })

  it.each(['handle', 'agent'])('resumes a pending %s wallet operation only for its owner', async kind => {
    const handle = kind === 'handle'
    const item = handle ? await createHandleClaimChallenge(principal) : await createAgentRegistrationChallenge({
      principal, controllerAddress: `0x${'2'.repeat(40)}`, agentAddress: `0x${'3'.repeat(40)}`,
      expiresAt: new Date(Date.now() + 3600000).toISOString(),
    })
    const capability = new URL(item.signingUrl!).pathname.split('/').pop()!
    const context = handle ? handleClaimContext : agentSigningContext
    const save = handle ? recordHandleSubmission : recordAgentSubmission
    const relay = handle ? relayHandleSigning : relayAgentSigning
    const prepare = handle ? prepareHandleSigning : prepareAgentSigning
    const finalize = (userOpHash?: string) => handle ? finalizeHandleSigning(capability, hash('c'), userOpHash)
      : finalizeAgentSigning(capability, { transactionHash: hash('c'), userOpHash })
    const table = handle ? 'libro_handle_claim_requests' : 'libro_agent_registrations'
    const conflict = { code: 'SUBMISSION_CONFLICT' }
    await expect(save(capability, hash('b'))).rejects.toMatchObject(conflict)
    await pool.query(`UPDATE ${table} SET transaction = '{"chainId":480}'`)
    test.identity = randomUUID()
    await expect(save(capability, hash('b'))).rejects.toMatchObject({ code: 'IDENTITY_MISMATCH' })
    test.identity = principal.identityId
    await save(capability, hash('B'))
    await save(capability, hash('b'))
    await expect(save(capability, hash('a'))).rejects.toMatchObject(conflict)
    await expect(relay(capability)).rejects.toMatchObject(conflict)
    expect(test.relay).not.toHaveBeenCalled()
    const prepared = { transaction: { chainId: 480 }, userOpHash: hash('b') }
    expect(await context(new Request('https://libro.test'), capability)).toMatchObject({ prepared })
    expect(await prepare(capability, null)).toMatchObject(prepared)
    await expect(finalize(hash('a'))).rejects.toMatchObject(conflict)
    expect((await pool.query('SELECT * FROM libro_registry_handle_claims')).rows).toHaveLength(0)
    await Promise.all([finalize(), finalize()])
    await finalize()
    await expect(save(capability, hash('a'))).rejects.toMatchObject(conflict)
    expect((await pool.query(`SELECT user_op_hash, transaction_hash FROM ${table}`)).rows)
      .toEqual([{ user_op_hash: hash('b'), transaction_hash: hash('c') }])
    expect((await pool.query('SELECT * FROM libro_registry_handle_claims')).rows).toHaveLength(1)
  })

  it('checks a prepared v1 agent registration against its stored registry after upgrade', async () => {
    const item = await createAgentRegistrationChallenge({ principal, controllerAddress: `0x${'2'.repeat(40)}`,
      agentAddress: `0x${'3'.repeat(40)}`, expiresAt: new Date(Date.now()+3600000).toISOString() })
    const registry = process.env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS
    await pool.query('UPDATE libro_agent_registrations SET registry_address=$1 WHERE id=$2', [registry, item.registrationId])
    await finalizeAgentSigning(new URL(item.signingUrl).pathname.split('/').pop()!, { transactionHash: hash('d') })
    expect(test.verifyAgent).toHaveBeenLastCalledWith(expect.objectContaining({ registryAddress: registry }))
  })

  it('records an implicit agent claim and verifies revocation before updating the database', async () => {
    const item = await createAgentRegistrationChallenge({ principal, controllerAddress: `0x${'2'.repeat(40)}`,
      agentAddress: `0x${'3'.repeat(40)}`, expiresAt: new Date(Date.now()+3600000).toISOString() })
    const capability = new URL(item.signingUrl).pathname.split('/').pop()!
    await finalizeAgentSigning(capability, { transactionHash: hash('d') })
    expect((await pool.query('SELECT * FROM libro_registry_handle_claims')).rows).toHaveLength(1)
    test.verifyRevoke.mockResolvedValue(false)
    await expect(revokeAgent(principal, item.registrationId, hash('e'))).rejects.toMatchObject({ code: 'REGISTRATION_PENDING' })
    expect((await pool.query('SELECT revoked_at FROM libro_agent_registrations')).rows[0].revoked_at).toBeNull()
    await expect(revokeAgent({ ...principal, identityId: randomUUID() }, item.registrationId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    test.verifyRevoke.mockResolvedValue(true)
    expect(await revokeAgent(principal, item.registrationId, hash('e'))).toMatchObject({ revoked: true })
    expect((await pool.query('SELECT revoked_at FROM libro_agent_registrations')).rows[0].revoked_at).not.toBeNull()
  })

  it('preserves actual verification age when issuing a grant and rejects stale MCP writes', async () => {
    await pool.query("UPDATE libro_identities SET verified_at = CURRENT_TIMESTAMP - INTERVAL '25 hours'")
    const verifier = 'x'.repeat(43)
    const code = await issueAuthorizationCode({ clientId: 'client', identityId: test.identity, redirectUri: 'https://client.test/callback',
      resource: principal.resource, scope: principal.scope, codeChallenge: createHash('sha256').update(verifier).digest('base64url') })
    const issued = await exchangeAuthorizationCode(new Request('https://libro.test/oauth/token'), new URLSearchParams({
      code, client_id: 'client', redirect_uri: 'https://client.test/callback', resource: principal.resource, code_verifier: verifier,
    }))
    const request = new Request('https://libro.test/mcp', { headers: { Authorization: `Bearer ${issued.accessToken}` } })
    const identified = await authenticateBearer(request)
    expect(() => assertPrincipalScope(identified, 'publish')).toThrowError('Verify with World ID again')
    await expect(authenticateBearer(request, 'publish')).rejects.toMatchObject({ code: 'invalid_token' })
    expect(() => assertPrincipalScope(identified, 'profile')).not.toThrow()
    const response = await mcp(new Request('https://libro.test/mcp', { method:'POST',
      headers: { Authorization: `Bearer ${issued.accessToken}`, 'Content-Type':'application/json', Accept:'application/json, text/event-stream', 'MCP-Protocol-Version':'2025-06-18' },
      body: JSON.stringify({ jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'publish_human',arguments:{publication:{}}} }),
    }))
    const wire = await response.text()
    const body = JSON.parse(wire.startsWith('event:') || wire.startsWith('data:') ? wire.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : wire)
    expect(JSON.parse(body.result.content[0].text).error.code).toBe('REAUTH_REQUIRED')
    expect((await pool.query('SELECT * FROM libro_publish_challenges')).rows).toHaveLength(0)
  })

  it('starts migrated-user login without cookies and rejects a proof for another session', async () => {
    const context = await loginContext({ purpose: 'login', handle: 'ada' }, new Request('https://libro.test/mcp'))
    expect(context.existingSessionId).toBe(sessionId)
    const payload = { protocol_version: '4.0', nonce: context.rpContext.nonce, environment: 'production',
      session_id: `session_${'3'.repeat(128)}`, responses: [{ identifier: 'proof_of_human', proof: [], session_nullifier: ['1','2'] }] }
    await expect(verifyIdentity({ payload, purpose: 'login' })).rejects.toMatchObject({ code: 'IDENTITY_MISMATCH' })
    expect(fetch).not.toHaveBeenCalled()
    payload.session_id = sessionId
    expect(await verifyIdentity({ payload, purpose: 'login' })).toMatchObject({ identityId: test.identity, created: false })
    await expect(verifyIdentity({ payload, purpose: 'login' })).rejects.toMatchObject({ code: 'INVALID_CONTEXT' })
  })
})
