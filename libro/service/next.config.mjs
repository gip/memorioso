import { checkVercelRegistries } from '../core/src/registry-config.ts'

checkVercelRegistries(process.env)

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
}

export default nextConfig
