/** @type {import('next').NextConfig} */

// When BUILD_TARGET=mobile we produce a fully static bundle (out/) that ships
// inside the native app. The normal Vercel web build keeps SSR/middleware/API
// routes and is unaffected.
const isMobile = process.env.BUILD_TARGET === "mobile"

// Files ending in .dev.tsx are pages only on a developer's machine and in the screen
// tests' own build, never in a build that ships.
const isScreenTest = process.env.CASTD_SCREEN_TEST === "1"
const isDev = process.env.NODE_ENV === "development" || isScreenTest

const nextConfig = {
  ...(isDev ? { pageExtensions: ["dev.tsx", "tsx", "ts", "jsx", "js"] } : {}),
  ...(isScreenTest ? { distDir: ".next-screens" } : {}),
  ...(isMobile ? { output: "export" } : {}),
  images: {
    // Static export can't use the Next image optimizer.
    unoptimized: isMobile,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'image.tmdb.org',
        pathname: '/t/p/**',
      },
    ],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
    ...(isScreenTest ? { tsconfigPath: "tsconfig.screens.json" } : {}),
  },
}

export default nextConfig
