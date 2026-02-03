const sessionBurnedModels = new Map<string, Set<string>>()

export function getBurnedModels(sessionID: string): Set<string> {
  const existing = sessionBurnedModels.get(sessionID)
  if (existing) {
    return existing
  }

  const created = new Set<string>()
  sessionBurnedModels.set(sessionID, created)
  return created
}

export function burnModel(sessionID: string, model: string): void {
  const burned = getBurnedModels(sessionID)
  burned.add(model)
}

export function clearSession(sessionID: string): void {
  sessionBurnedModels.delete(sessionID)
}

/** @internal For testing only */
export function _resetForTesting(): void {
  sessionBurnedModels.clear()
}
