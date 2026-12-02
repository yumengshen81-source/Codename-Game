const PARAMS_KEY = 'code-party:route-params'

export function readRouteParams(): Record<string, unknown> {
  const hostParams = (window as any).App?.context?.params
  if (hostParams && typeof hostParams === 'object' && Object.keys(hostParams).length > 0) {
    return hostParams as Record<string, unknown>
  }
  try {
    return JSON.parse(sessionStorage.getItem(PARAMS_KEY) || '{}') as Record<string, unknown>
  } catch {
    return {}
  }
}

export function goTo(page: string, params: Record<string, unknown> = {}) {
  sessionStorage.setItem(PARAMS_KEY, JSON.stringify(params))
  if (window.parent !== window && window.App?.transitionTo) {
    window.App.transitionTo(page, params)
    return
  }
  window.location.assign(`${page}.html`)
}
