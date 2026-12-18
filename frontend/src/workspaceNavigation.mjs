// Routing decisions are separate from intentional account-exit actions.
export function initialWorkspaceRoute(account, hash, saved, workspaceRoutes) {
  if (!account) return 'home'
  const current = hash.slice(1)
  if (workspaceRoutes.includes(current)) {
    return current === 'workspace' || saved?.result ? current : 'workspace'
  }
  if (saved?.result && workspaceRoutes.includes(saved.route)) return saved.route
  return 'workspace'
}

export function initialManualMode(saved) {
  // A fresh example uses AI-assisted mode. Refresh preserves a deliberate choice.
  return saved?.manualMode === true
}

export function hashNavigation({ account, currentRoute, currentHash, newHash, oldHash, workspaceRoutes }) {
  // A queued hashchange from before login/route replacement is not a new exit.
  if (newHash !== currentHash) return { action: 'ignore' }
  if (!account) return currentHash === '#home'
    ? { action: 'navigate', route: 'home' }
    : { action: 'restore', route: 'home' }
  const target = currentHash.slice(1)
  if (workspaceRoutes.includes(target)) return { action: 'navigate', route: target }
  // Invalid/empty hashes are not requests to log out. Only an actual transition
  // from the active workspace route to #home is treated as a browser-back exit.
  if (target === 'home' && workspaceRoutes.includes(currentRoute) && oldHash === `#${currentRoute}`) {
    return { action: 'exit', route: currentRoute }
  }
  return { action: 'restore', route: currentRoute }
}

export function exitConfirmation(account, hasReport) {
  if (!account) return null
  if (account.kind === 'demo') return hasReport
    ? 'Exit demo? Export any demo project work you want to keep before leaving.'
    : null
  return 'Are you sure you want to log out? Export any project work you want to keep before leaving.'
}
