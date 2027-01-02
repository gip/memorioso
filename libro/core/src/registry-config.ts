type RegistryEnvironment = {
  NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS?: string
  NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS?: string
  NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS?: string
}

export function requireRegistryPair(env: RegistryEnvironment) {
  const v1 = (env.NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS || env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS || '').toLowerCase()
  const v2 = (env.NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS || '').toLowerCase()
  const valid = (value: string): value is `0x${string}` => /^0x[0-9a-f]{40}$/.test(value) && !/^0x0{40}$/.test(value)
  if (!valid(v1)) throw new Error('NEXT_PUBLIC_LIBRO_V1_REGISTRY_ADDRESS must be a non-zero address')
  if (!valid(v2) || v2 === v1) throw new Error('NEXT_PUBLIC_LIBRO_V2_REGISTRY_ADDRESS must be a distinct non-zero address')
  return { v1, v2 }
}

export function checkVercelRegistries(env: Record<string, string | undefined>) {
  if (env.VERCEL_ENV === 'production' || env.VERCEL_GIT_COMMIT_REF === 'stage' || env.VERCEL_TARGET_ENV === 'stage') {
    requireRegistryPair(env)
  }
}
