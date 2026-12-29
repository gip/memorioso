import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Pool } from 'pg'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { NextRequest } from 'next/server'

const test = vi.hoisted(() => {
  const url = process.env.LIBRO_TEST_DATABASE_URL
  const schema = `p1_memorioso_${process.pid}`
  if (url) { const scoped = new URL(url); scoped.searchParams.set('options', `-c search_path=${schema},public`); process.env.DATABASE_URL = scoped.toString() }
  return { url, schema, user: { id: 0, handle:'ada' }, service:vi.fn(), status:vi.fn(), challenge:vi.fn(), revision:vi.fn(), list:vi.fn(), record:vi.fn(), revisionStatus:vi.fn() }
})
vi.mock('next/cache', async original => ({ ...await original<object>(), revalidateTag: vi.fn(), cacheTag: vi.fn(), cacheLife: vi.fn() }))
vi.mock('@/lib/auth-user', () => ({ getAuthenticatedUser: async () => test.user }))
vi.mock('@/lib/libro-service/token-store', () => ({ getLibroAccessToken: async () => 'oauth-token' }))
vi.mock('@/lib/libro-service/client', async original => ({
  ...await original<object>(), listServicePublications: test.list,
  serviceUserRequest: test.service, getServiceHumanPublicationStatus: test.status,
  createServiceHumanPublication: test.challenge, getServicePublication: test.record,
  getServicePublicationRevisionStatus: test.revisionStatus,
}))
vi.mock('@/lib/publication-revisions', () => ({ getRevisionSource: test.revision, PublicationRevisionError: class extends Error {} }))
import { POST as claim } from '@/app/api/libro/handle-claim/route'
import { PUT as saveAgent } from '@/app/api/libro/agent-registration/[registrationId]/submission/route'
import { PUT as prepareAgent } from '@/app/api/libro/agent-registration/[registrationId]/prepare/route'
import { POST as saveDraft } from '@/app/api/draft/route'
import { POST as publishContext } from '@/app/api/world-id/publish-context/route'
import { cleanupFinishedPublishChallenges, getLockedDraftForPublish } from '@/lib/publish-validation'
import { pool } from '@/lib/db'
import { getCachedPublicationPage } from '@/lib/db/publication-cache'
import { getLatestPublications } from '@/lib/db/objects'
import { POST as createConnection } from '@/app/api/extension/auth/connect/route'
import { GET as consentPage, POST as approveConnection } from '@/app/api/extension/auth/connect/[id]/route'
import { POST as pollConnection } from '@/app/api/extension/auth/connect/[id]/token/route'
import { PATCH as updateProfile } from '@/app/api/author/[authorId]/route'
import { GET as openDraft } from '@/app/api/draft/[draftId]/route'
import { GET as publicationStatus, PUT as saveSubmission } from '@/app/api/draft/[draftId]/publish/status/route'

let admin:Pool
let authorId:string
const request=(url:string,body?:URLSearchParams,origin='https://memorioso.test')=>new NextRequest(url,{method:body?'POST':'GET',headers:{Origin:origin},...(body?{body}: {})})
describe.skipIf(!test.url)('Memorioso cutover with Postgres',()=>{
  beforeAll(async()=>{
    admin=new Pool({connectionString:test.url})
    await admin.query(`CREATE SCHEMA ${test.schema}`)
    await pool.query(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'))
    process.env.LIBRO_SERVICE_WRITES_ENABLED='1';process.env.NEXT_PUBLIC_APP_URL='https://memorioso.test';process.env.SESSION_SECRET='test-session-secret-at-least-thirty-two-bytes'
    test.user.id=(await pool.query("INSERT INTO users (handle,libro_identity_status,libro_identity_id) VALUES ('ada','legacy',$1) RETURNING id",[randomUUID()])).rows[0].id
    authorId=randomUUID()
    await pool.query(`INSERT INTO authors (id,"userId",name,handle) VALUES ($1,$2,'Ada','ada')`,[authorId,test.user.id])
  })
  afterAll(async()=>{await pool.end();await admin.query(`DROP SCHEMA ${test.schema} CASCADE`);await admin.end()})
  it('recovers legacy claims and agent registrations and retires both submission paths after cutover', async () => {
    const capability = randomUUID()
    const registrationId = randomUUID()
    const params = Promise.resolve({ registrationId })
    const registry = '0x' + '2'.repeat(40)
    const hash = '0x' + 'b'.repeat(64)
    const post = (body: object) => new NextRequest('https://memorioso.test/', { method: 'POST', body: JSON.stringify(body) })
    const handle = (tool: string, userOpHash?: string) => claim(post({ tool, capability, userOpHash }))
    const agent = (userOpHash: string) => saveAgent(post({ userOpHash }), { params })
    expect((await handle('handle_signing_submission', hash)).status).toBe(410)
    expect((await agent(hash)).status).toBe(410)
    vi.stubEnv('LIBRO_SERVICE_WRITES_ENABLED', '0')
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS', '0x' + '1'.repeat(40))
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS', registry)
    vi.stubEnv('WORLD_ID_RP_ID', 'rp_0000000000000001')
    try {
      await pool.query(`INSERT INTO libro_handle_claim_requests (id,"userId",handle,registry_address,signal_hash,transaction)
        VALUES ($1,$2,'ada',$3,'signal','{}')`, [capability, test.user.id, registry])
      await pool.query(`INSERT INTO libro_agent_registrations
        (id,"userId","authorId",registration_hash,handle_hash,session_commitment,controller_address,agent_address,
         scope,valid_from,expires_at,nonce,signal,signal_hash,payload,chain_id,registry_address,transaction)
        VALUES ($1,$2,$3,'reg','handle','session','controller','agent',1,now(),now()+interval '1 hour',
          'nonce','signal','hash','{}',480,$4,'{}')`, [registrationId, test.user.id, authorId, registry])
      for (const submit of [(value: string) => handle('handle_signing_submission', value), agent]) {
        expect((await submit('invalid')).status).toBe(400)
        expect((await submit(hash)).status).toBe(200)
        expect((await submit(hash)).status).toBe(200)
        expect((await submit('0x' + 'a'.repeat(64))).ok).toBe(false)
      }
      expect(await (await handle('handle_signing_context')).json()).toMatchObject({ prepared: { userOpHash: hash } })
      expect(await (await handle('handle_signing_relay')).json()).toMatchObject({ message: expect.stringContaining('pending') })
      expect(await (await prepareAgent(post({}), { params })).json()).toMatchObject({ userOpHash: hash, registrationId })
    } finally { vi.unstubAllEnvs() }
  })

  it.each([false, true])('saves and prepares a draft against real SQL (revision=%s)', async revision => {
    const draftId = randomUUID()
    const predecessor = revision ? '321' : null
    const prose = { title: 'A title', subtitle: '', content: { html: '<p>Human writing.</p>' } }
    const post = (body: object) => new NextRequest('https://memorioso.test/', { method: 'POST', body: JSON.stringify(body) })
    test.revision.mockResolvedValue({
      previousPublicationId: predecessor, initiallyPublishedAt: '2026-01-01T00:00:00.000Z', revisionNumber: 2,
      previousPublication: { chain_id: 480, registry_address: '0x' + '1'.repeat(40), signal_hash: '0x' + 'a'.repeat(64) },
      draft: { authorId, publicationType: 'article', access: 'gated' }, priceUsd: '0.250000',
    })
    test.challenge.mockResolvedValue({ challengeId: randomUUID(), signalHash: '0x' + (revision ? 'd' : 'e').repeat(64), signingUrl: 'https://memorioso.test/sign' })
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS', '0x' + '1'.repeat(40))
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS', '0x' + '2'.repeat(40))
    try {
      const saved = await saveDraft(post({ ...prose, authorId, id: draftId, publicationType: 'article', previousPublicationId: predecessor }))
      expect(saved.status).toBe(200)
      const expected = { access: revision ? 'gated' : 'public', access_price_usd: revision ? '0.250000' : null }
      const client = await pool.connect()
      try {
        expect(await getLockedDraftForPublish(client, draftId, test.user.id)).toMatchObject(expected)
      } finally { client.release() }
      const response = await publishContext(post({ ...prose, draftId }))
      expect(response.status).toBe(200)
      const pending = await pool.query('SELECT * FROM pending_libro_publications WHERE "draftId" = $1', [draftId])
      expect(pending.rows[0]).toMatchObject({ ...expected, previous_publication_id: predecessor })
    } finally { vi.unstubAllEnvs() }
  })

  it('sweeps abandoned prose while retaining expired prepared operations', async () => {
    const draftId = randomUUID()
    await pool.query(`INSERT INTO drafts (id,"userId","authorId",status,title,content,history)
      VALUES ($1,$2,$3,'editing','Title','{}','{}')`, [draftId, test.user.id, authorId])
    const ids = [randomUUID(), randomUUID()]
    for (const id of ids) {
      await pool.query(`INSERT INTO world_id_publish_challenges
        (id,"userId","draftId",nonce,session_commitment,signal_text,signal_hash,publication,expires_at)
        VALUES ($1,$2,$3,$4,'commitment','text','hash','{}',CURRENT_TIMESTAMP - INTERVAL '2 days')`,
        [id, test.user.id, draftId, randomUUID()])
    }
    await pool.query(`INSERT INTO libro_publish_registrations
      ("userId","draftId","challengeId",signal_hash,contract_signal_hash,handle_hash,session_commitment,session_nullifier,
       chain_id,registry_address,proof,transaction,transaction_hash)
      VALUES ($1,$2,$3,'hash','hash','handle','commitment','1',480,'registry','{}','{}','tx')`, [test.user.id, draftId, ids[0]])
    const client = await pool.connect()
    try { await cleanupFinishedPublishChallenges(client) } finally { client.release() }
    expect((await pool.query('SELECT id FROM world_id_publish_challenges WHERE "draftId"=$1', [draftId])).rows).toEqual([{ id: ids[0] }])
    vi.stubEnv('LIBRO_SERVICE_WRITES_ENABLED', '0')
    try {
      const context = { params: Promise.resolve({ draftId }) }
      const open = async () => (await openDraft(request('https://memorioso.test/draft'), context)).json()
      expect(await open()).toMatchObject({ recovery: { transactionHash: 'tx' } })
      const registrationId = (await open()).recovery.registrationId
      await pool.query('UPDATE libro_publish_registrations SET transaction_hash=NULL WHERE id=$1', [registrationId])
      const wallet = (userOpHash: string) => saveSubmission(new NextRequest('https://memorioso.test/status', {
        method: 'PUT', body: JSON.stringify({ registrationId, userOpHash }),
      }), context)
      const userOpHash = '0x' + '9'.repeat(64)
      expect((await wallet(userOpHash)).status).toBe(200)
      expect((await wallet('0x' + '1'.repeat(64))).status).toBe(409)
      expect(await open()).toMatchObject({ recovery: { registrationId, userOpHash } })
    } finally { vi.unstubAllEnvs() }
  })

  it('keeps the previous app claim insert compatible with registry-specific claims', async () => {
    const values = [test.user.id, 'ada', 'hash', 'commitment', 'v1-tx']
    const sql = `INSERT INTO libro_handle_claims ("userId",handle,handle_hash,session_commitment,transaction_hash,finalized_at)
      VALUES ($1,$2,$3,$4,$5,now()) ON CONFLICT ("userId") DO NOTHING`
    await pool.query(sql, values)
    expect((await pool.query(sql, values)).rowCount).toBe(0)
    await pool.query(`INSERT INTO libro_registry_handle_claims
      ("userId",handle,handle_hash,session_commitment,transaction_hash,finalized_at,registry_address)
      VALUES ($1,$2,$3,$4,'v2-tx',now(),$5) ON CONFLICT ("userId",registry_address) DO NOTHING`,
      [...values.slice(0, 4), '0x' + '2'.repeat(40)])
  })

  it('repairs the shadow-copy gap and synchronizes subsequent legacy publications and prices',async()=>{
    await pool.query('DROP TRIGGER sync_legacy_publication_policy ON publications')
    const id=(await pool.query(`INSERT INTO publications ("userId","authorId",title,content,signal,proof,version,access,access_price_usd,date)
      VALUES ($1,$2,'Legacy','{}','{}',$3,'1','gated',0.05,CURRENT_TIMESTAMP) RETURNING id`,[test.user.id,authorId,{signal_hash:`0x${'a'.repeat(64)}`}])).rows[0].id
    await pool.query(await readFile(new URL('../db/migrations/021_libro_legacy_policy_sync.sql',import.meta.url),'utf8'))
    expect((await pool.query('SELECT access FROM publication_policies WHERE publication_id=$1',[id])).rows[0].access).toBe('gated')
    await pool.query('UPDATE publications SET access_price_usd=0.25 WHERE id=$1',[id])
    expect(Number((await pool.query('SELECT access_price_usd FROM publication_policies WHERE publication_id=$1',[id])).rows[0].access_price_usd)).toBe(0.25)
    await pool.query(`INSERT INTO publications ("userId","authorId",title,content,signal,proof,version,date) VALUES ($1,$2,'Next','{}','{}',$3,'1',CURRENT_TIMESTAMP)`,[test.user.id,authorId,{signal_hash:`0x${'b'.repeat(64)}`}])
    const policies = (await pool.query('SELECT * FROM publication_policies ORDER BY publication_id')).rows
    expect(policies).toHaveLength(2)
    await pool.query(`INSERT INTO publication_access_grants
      ("publicationId",payer_address,scheme,network,asset_address,amount,valid_before,authorization_nonce,token_hash)
      VALUES ($1,'payer','exact','eip155:480','asset',250000,CURRENT_TIMESTAMP + INTERVAL '1 hour','nonce','token')`, [policies[1].publication_id])
    expect((await pool.query('SELECT * FROM publication_access_grants')).rows).toHaveLength(1)
  })
  it('batches missing webhook projections and uses only locally approved excerpts', async () => {
    const ids = ['501', '502']
    const summary = (id: string, rootPublicationId: string) => ({
      id, title: id, authorId, excerpt: 'text '.repeat(120) + 'END', revision: { rootPublicationId },
    })
    await pool.query(`INSERT INTO publication_policies (publication_id, signal_hash, "authorId", access, root_publication_id)
      VALUES (501,'first',$1,'gated',501), (502,'second',$1,'public',502)`, [authorId])
    test.list.mockResolvedValueOnce([summary('511','501'), summary('512','502'), summary('513','503')])
      .mockResolvedValueOnce([summary('502','502'), summary('501','501')])
    vi.stubEnv('LIBRO_SERVICE_READS_ENABLED', '1')
    try {
      const items = await getLatestPublications(3, 0, 'all')
      expect(items.map(item => item.id)).toEqual(ids)
      expect(items[0].publication_excerpt).not.toContain('END')
      expect(items[1].publication_excerpt).toContain('END')
      expect(test.list).toHaveBeenCalledTimes(2)
      expect(test.list.mock.calls[1][0].publicationIds.sort()).toEqual(ids)
    } finally { vi.unstubAllEnvs() }
  })

  it('mints an extension session after automatic browser connection, bound to the polling secret',async()=>{
    const started=await (await createConnection()).json()
    const context={params:Promise.resolve({id:started.id})}
    const tokenRequest=(token:string)=>new NextRequest('https://memorioso.test/token',{method:'POST',headers:{Authorization:`Bearer ${token}`}})
    expect((await pollConnection(tokenRequest('x'.repeat(43)),context)).status).toBe(401)
    expect((await pollConnection(tokenRequest(started.pollToken),context)).status).toBe(202)
    const html=await (await consentPage(request('https://memorioso.test/connect'),context)).text()
    expect(html).toContain('document.forms[0].submit()')
    expect(html).not.toContain('Connect extension</button>')
    const csrf=html.match(/name="csrf" value="([^"]+)"/)![1]
    expect((await approveConnection(request('https://memorioso.test/connect',new URLSearchParams({csrf}),'https://attacker.test'),context)).status).toBe(403)
    expect((await approveConnection(request('https://memorioso.test/connect',new URLSearchParams({csrf})),context)).status).toBe(200)
    const result=await (await pollConnection(tokenRequest(started.pollToken),context)).json()
    expect(result.token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect((await pool.query('SELECT "userId" FROM libro_extension_sessions')).rows[0].userId).toBe(test.user.id)
    expect((await (await pollConnection(tokenRequest(started.pollToken),context)).json()).token).toBe(result.token)
  })
  it('updates canonical profile first and scopes updates to the owned author',async()=>{
    test.service.mockResolvedValue({author:{id:authorId,name:'Ada Updated',bio:'Bio',handle:'ada'}})
    const req=()=>new NextRequest('https://memorioso.test/profile',{method:'PATCH',body:JSON.stringify({name:'Ada Updated',bio:'Bio'})})
    expect((await updateProfile(req(),{params:Promise.resolve({authorId:randomUUID()})})).status).toBe(404)
    expect(test.service).not.toHaveBeenCalled()
    expect((await updateProfile(req(),{params:Promise.resolve({authorId})})).status).toBe(200)
    expect(test.service).toHaveBeenCalledWith(test.user.id,'profile','update_profile',{name:'Ada Updated',bio:'Bio'})
    expect((await pool.query('SELECT name FROM authors WHERE id=$1',[authorId])).rows[0].name).toBe('Ada Updated')
  })
  it('uses only an acknowledged, matching local publication and enforces draft ownership',async()=>{
    process.env.LIBRO_OAUTH_CLIENT_ID='memorioso'
    const draftId=randomUUID(), challengeId=randomUUID(), signalHash=`0x${'c'.repeat(64)}`
    await pool.query(`INSERT INTO drafts (id,"userId","authorId",status,title,content,history)
      VALUES ($1,$2,$3,'editing','A title','{"html":"Human writing."}','{}')`,[draftId,test.user.id,authorId])
    await pool.query(`INSERT INTO pending_libro_publications
      (service_challenge_id,client_reference,"userId","authorId","draftId",signal_hash,access)
      VALUES ($1,$2,$3,$4,$5,$6,'gated')`,[challengeId,challengeId,test.user.id,authorId,draftId,signalHash])
    await pool.query(`INSERT INTO publication_policies
      (publication_id,signal_hash,"authorId",origin_client_id,access)
      VALUES (42,$1,$2,'memorioso','gated')`,[signalHash,authorId])
    const context={params:Promise.resolve({draftId})}
    test.status.mockResolvedValue({state:'prepared',signalHash,publicationId:null,transactionHash:null})
    expect(await (await publicationStatus(request('https://memorioso.test/status'),context)).json()).toMatchObject({state:'prepared'})
    expect(test.status).toHaveBeenCalledOnce()
    await pool.query('UPDATE pending_libro_publications SET acknowledged_at=CURRENT_TIMESTAMP WHERE service_challenge_id=$1',[challengeId])
    expect(await (await publicationStatus(request('https://memorioso.test/status'),context)).json()).toMatchObject({state:'finalized',publicationId:'42'})
    expect(test.status).toHaveBeenCalledOnce()
    await pool.query("UPDATE publication_policies SET origin_client_id='another-client' WHERE publication_id=42")
    expect(await (await publicationStatus(request('https://memorioso.test/status'),context)).json()).toMatchObject({state:'prepared'})
    expect(test.status).toHaveBeenCalledTimes(2)
    const ownerId=test.user.id
    test.user.id=ownerId+100
    try {
      expect((await publicationStatus(request('https://memorioso.test/status'),context)).status).toBe(404)
      expect(test.status).toHaveBeenCalledTimes(2)
    } finally {test.user.id=ownerId}
  })

  it('starts a revision of a verified import with one service read and the local policy', async () => {
    const [{ publication, signalHash }] = JSON.parse(await readFile(
      new URL('../../libro/core/fixtures/publication-v2-vectors.json', import.meta.url), 'utf8',
    ))
    const { getRevisionSource } = await vi.importActual<typeof import('@/lib/publication-revisions')>('@/lib/publication-revisions')
    vi.stubEnv('LIBRO_SERVICE_READS_ENABLED', '1')
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS', '0x' + '1'.repeat(40))
    vi.stubEnv('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS', publication.publication_registry)
    try {
      const registration = {
        chain_id: 480, registry_address: publication.publication_registry,
        handle_hash: publication.author_handle_hash_libro, signal_hash: signalHash,
        transaction_hash: '0x' + '9'.repeat(64), authorship_class: 'human',
      }
      const record = {
        id: '803', authorId, signal: publication, signalHash, version: 'libro-v2',
        revision: { isLatest: true, statusAvailable: true, revisionNumber: 1, initiallyPublishedAt: publication.publication_date },
        proof: { proof_type: 'libro_chain_import', manifest: { schema: 'libro-embed-v1', claim: 'human-signed', publication, registration } },
      }
      test.record.mockResolvedValue(record)
      await expect(getRevisionSource('803')).rejects.toMatchObject({ status: 404 })
      expect(test.record).not.toHaveBeenCalled()
      await pool.query(`INSERT INTO publication_policies (publication_id,signal_hash,"authorId",access)
        VALUES (803,$1,$2,'gated')`, [signalHash, authorId])
      await expect(getRevisionSource('803')).resolves.toMatchObject({
        draft: { access: 'gated', authorId }, revisionNumber: 2, previousPublication: { signal_hash: signalHash },
      })
      expect(test.record).toHaveBeenCalledTimes(1)
      test.record.mockResolvedValue({ ...record, revision: { ...record.revision, statusAvailable: false } })
      await expect(getRevisionSource('803')).rejects.toMatchObject({ status: 503 })
    } finally { vi.unstubAllEnvs() }
  })

  it('requires a local policy and reads the signed body and proof together without live status', async () => {
    vi.stubEnv('LIBRO_SERVICE_READS_ENABLED', '1')
    try {
      const { getPublicationVersionStatus } = await vi.importActual<typeof import('@/lib/publication-revisions')>('@/lib/publication-revisions')
      const signal = { publication_title: 'Exact version' }
      const proof = { proof_type: 'session' }
      test.record.mockReset().mockResolvedValue({ signal, proof, version: 'libro-v2' })
      expect(await getCachedPublicationPage('804')).toEqual({ publication: null, proof: null, access: null })
      await expect(getPublicationVersionStatus('804')).rejects.toMatchObject({ status: 404 })
      expect(test.revisionStatus).not.toHaveBeenCalled()
      expect(test.record).not.toHaveBeenCalled()
      await pool.query(`INSERT INTO publication_policies (publication_id,signal_hash,"authorId",access)
        VALUES (804,$1,$2,'gated')`, ['0x' + '84'.repeat(32), authorId])
      expect(await getCachedPublicationPage('804')).toEqual({
        publication: { ...signal, version: 'libro-v2' }, proof, access: { access: 'gated', priceUsd: null },
      })
      expect(test.revisionStatus).not.toHaveBeenCalled()
      test.revisionStatus.mockResolvedValue({ isLatest: false, statusAvailable: true, pending: true })
      await expect(getPublicationVersionStatus('804')).resolves.toMatchObject({ isLatest: false, pending: true })
      expect(test.revisionStatus).toHaveBeenCalledExactlyOnceWith('804')
      expect(test.record).toHaveBeenCalledExactlyOnceWith('804', { includeRevision: false })
    } finally { vi.unstubAllEnvs() }
  })

  it('replays the original event through polling and preserves later draft edits', async () => {
    process.env.LIBRO_OAUTH_CLIENT_ID = 'memorioso'
    const draftId = randomUUID(), challengeId = randomUUID(), eventId = randomUUID()
    const hash = '0x' + '7'.repeat(64)
    await pool.query(`INSERT INTO drafts (id,"userId","authorId",status,title,content,history,previous_publication_id)
      VALUES ($1,$2,$3,'editing','Original','{"html":"Draft"}','{}',701)`, [draftId, test.user.id, authorId])
    await pool.query(`INSERT INTO pending_libro_publications
      (service_challenge_id,client_reference,"userId","authorId","draftId",signal_hash,access,previous_publication_id,draft_version)
      VALUES ($1,'ref',$2,$3,$4,$5,'gated',701,0)`, [challengeId, test.user.id, authorId, draftId, hash])
    await pool.query(`UPDATE drafts SET title = 'Later edit' WHERE id = $1`, [draftId])
    const event = {
      id: eventId, occurredAt: new Date().toISOString(), originClientId: 'memorioso', aggregateId: '702',
      type: 'publication.finalized' as const,
      data: { publicationId: '702', authorId, clientReference: 'ref', signalHash: hash,
        revision: { rootPublicationId: '701', previousPublicationId: '701', revisionNumber: 2, initiallyPublishedAt: new Date().toISOString() } },
    }
    test.status.mockResolvedValue({ state: 'finalized', signalHash: hash, publicationId: '702', event })
    const opened = await openDraft(request('https://memorioso.test/draft'), { params: Promise.resolve({ draftId }) })
    expect(await opened.json()).toMatchObject({ recovery: { service: true, challengeId } })
    const poll = () => publicationStatus(request('https://memorioso.test/status'), { params: Promise.resolve({ draftId }) })
    expect((await poll()).status).toBe(502)
    expect((await pool.query('SELECT * FROM processed_libro_events WHERE event_id=$1', [eventId])).rowCount).toBe(0)
    await pool.query(`INSERT INTO publication_policies (publication_id, signal_hash, "authorId", origin_client_id, access)
      VALUES (701,$1,$2,'memorioso','gated')`, ['0x' + '8'.repeat(64), authorId])
    expect(await (await poll()).json()).toMatchObject({ state: 'finalized', publicationId: '702' })
    expect((await pool.query('SELECT * FROM publication_policies WHERE publication_id=702')).rows[0])
      .toMatchObject({ root_publication_id: '701', previous_publication_id: '701', revision_number: 2, access: 'gated' })
    expect((await pool.query('SELECT * FROM drafts WHERE id=$1', [draftId])).rows[0])
      .toMatchObject({ status: 'editing', edit_version: 2, title: 'Later edit', previous_publication_id: '702' })
    const reopened = await openDraft(request('https://memorioso.test/draft'), { params: Promise.resolve({ draftId }) })
    expect(await reopened.json()).toMatchObject({ recovery: null, data: { previousPublicationId: '702' } })
    const { projectLibroEvent } = await import('./project-event')
    expect(await projectLibroEvent(event)).toMatchObject({ duplicate: true })
    test.status.mockReset()
  })
})
