'use client'

import { MiniKitProvider } from '@worldcoin/minikit-js/minikit-provider'

// Only routes that can initiate wallet transactions need the native bridge.
export function WorldWalletProvider({ children }: { children: React.ReactNode }) {
  return (
    <MiniKitProvider props={{ appId: process.env.NEXT_PUBLIC_WORLD_ID_APP_ID }}>
      {children}
    </MiniKitProvider>
  )
}
