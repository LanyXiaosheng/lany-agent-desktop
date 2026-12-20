import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
  images: {
    unoptimized: true
  },
  turbopack: {
    root: process.cwd()
  }
}

const withMDX = createMDX()

export default withMDX(nextConfig)
