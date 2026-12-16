const dashboardApiUrl = (process.env.NEXT_PUBLIC_API_URL || '/api/v1').replace(/\/+$/, '')

function resolveVercelPublicOrigin(): string | null {
  const productionHost = process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL?.trim()
  const previewHost = process.env.NEXT_PUBLIC_VERCEL_URL?.trim()
  const host = productionHost || previewHost
  if (!host) return null
  const normalized = host.replace(/^https?:\/\//, '').replace(/\/+$/, '')
  return normalized ? `https://${normalized}` : null
}

function sdkScriptFromApi(apiUrl: string): string {
  try {
    const url = new URL(apiUrl)
    return `${url.origin}/sdk/guidekit-sdk.js`
  } catch {
    const origin = resolveVercelPublicOrigin()
    return origin ? `${origin}/sdk/guidekit-sdk.js` : '/sdk/guidekit-sdk.js'
  }
}

export const GUIDEKIT_PACKAGE_NAME = '@guidekit/sdk'
export const GUIDEKIT_API_URL = dashboardApiUrl
export const GUIDEKIT_SCRIPT_URL =
  process.env.NEXT_PUBLIC_GUIDEKIT_SCRIPT_URL || sdkScriptFromApi(GUIDEKIT_API_URL)

export function resolveClientScriptUrl(): string {
  if (!GUIDEKIT_SCRIPT_URL.startsWith('/')) return GUIDEKIT_SCRIPT_URL
  if (typeof window !== 'undefined' && window.location.origin) {
    return `${window.location.origin}${GUIDEKIT_SCRIPT_URL}`
  }
  return GUIDEKIT_SCRIPT_URL
}

export function originEnvironment(origin: string): 'development' | 'production' {
  try {
    const hostname = new URL(origin).hostname
    return hostname === 'localhost' || hostname === '127.0.0.1'
      ? 'development'
      : 'production'
  } catch {
    return 'production'
  }
}
