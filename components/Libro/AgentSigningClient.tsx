'use client'

import { ClaimClient } from '@/components/Libro/ClaimClient'

import { browserMcp } from '@/lib/libro-service/browser-mcp'

import { WorldIdSessionWidget } from '@/components/WorldIdSessionWidget'

import { Button } from '@/components/ui/button'
import { useMemo, useState } from 'react'
import { CredentialRequest, type IDKitResultSession, type RpContext } from '@worldcoin/idkit'
import { submitPreparedSigning, type PreparedSigning } from '@/lib/libro-service/wallet-submission'

type Prepared = PreparedSigning & { registrationId: string }

type Context = {
  appId: `app_${string}`
  environment: 'production' | 'staging'
  rpContext: RpContext
  existingSessionId: `session_${string}`
  registrationHash: string
  payload: { signal?: string }
}

export function AgentSigningClient({ capability, signal }: { capability: string; signal: string }) {
  const [claim, setClaim] = useState<{ capability: string; signal: string } | null>(null)
  const [context, setContext] = useState<Context | null>(null)
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const constraints = useMemo(() => CredentialRequest('proof_of_human', { signal }), [signal])

  async function begin() {
    setError('')
    try {
      const body = await browserMcp<Context & { prepared?: Prepared; claim?: { capability: string; signal: string } }>('agent_signing_context', { capability })
      if (body.claim) { setClaim(body.claim); return }
      setClaim(null)
      if (body.prepared) { await complete(body.prepared); return }
      setContext(body)
      setOpen(true)
    } catch (reason) { setStatus(''); setError(reason instanceof Error ? reason.message : 'Could not start authorization') }
  }

  async function authorize(idkitResult: IDKitResultSession) {
    setStatus('Preparing agent authorization…')
    const prepared = await browserMcp<Prepared>('agent_signing_prepare', { capability, idkitResult })
    await complete(prepared)
  }

  async function complete(prepared: Prepared) {
    setStatus('Confirming agent authorization…')
    const submission = await submitPreparedSigning(
      prepared.registrationId, prepared, {
        save: userOpHash => browserMcp('agent_signing_submission', { capability, userOpHash }),
        relay: () => browserMcp<{ transactionHash: string }>('agent_signing_relay', { capability }),
      },
    )
    await browserMcp('agent_signing_finalize', { capability, ...submission })
    setStatus('Agent authorized. Return to your MCP client.')
  }

  return <div className="space-y-3">
    {claim && <ClaimClient autoStart capability={claim.capability} signal={claim.signal} onComplete={() => { setClaim(null); void begin() }} />}
    <Button type="button" onClick={begin}>Authorize agent with World ID</Button>
    {status && <p className="text-sm text-muted-foreground" role="status">{status}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {context && <WorldIdSessionWidget
      mobileOperation={{ kind: 'agent-signing', capability }}
      open={open}
      onOpenChange={setOpen}
      app_id={context.appId}
      rp_context={context.rpContext}
      require_user_presence={true}
      existing_session_id={context.existingSessionId}
      environment={context.environment}
      constraints={constraints}
      polling={{ interval: 1000, timeout: 120_000 }}
      handleVerify={authorize}
      onSuccess={() => setOpen(false)}
      onError={(code) => setError(`World ID failed: ${code}`)}
    />}
  </div>
}
