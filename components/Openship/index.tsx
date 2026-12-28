'use client'

import { useState, type ReactNode } from 'react'
import { ButtonTabs } from '@/components/Tabs'

type View = 'human' | 'agent'

const VIEWS: { value: View; label: string }[] = [
  { value: 'human', label: 'For people' },
  { value: 'agent', label: 'For agents' },
]

type Props = {
  human: ReactNode
  agent: ReactNode
}

/**
 * Both views are rendered on the server and passed in as props, so switching between them ships no
 * content to the client — only the toggle itself is interactive.
 */
const OpenshipViews = ({ human, agent }: Props) => {
  const [view, setView] = useState<View>('human')

  return (
    <div>
      <ButtonTabs id="openship" label="OpenShip audience" tabs={VIEWS} active={view} onChange={setView} />
      <div id="openship-panel" role="tabpanel" aria-labelledby={`openship-tab-${view}`} className="pt-8">
        {view === 'human' ? human : agent}
      </div>
    </div>
  )
}

export default OpenshipViews
