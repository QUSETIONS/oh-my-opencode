export class AllModelsExhaustedError extends Error {
  readonly availableModels: string[]
  readonly burnedModels: string[]
  readonly lastError?: unknown

  constructor(availableModels: string[], burnedModels: string[], lastError?: unknown) {
    super("All models in the fallback chain have been exhausted")
    this.name = "AllModelsExhaustedError"
    this.availableModels = availableModels
    this.burnedModels = burnedModels
    this.lastError = lastError
  }
}

export function isRecoverableError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false
  }

  const anyError = error as {
    status?: number
    statusCode?: number
    code?: string
    message?: string
    response?: { status?: number }
  }
  const status = anyError.status ?? anyError.statusCode ?? anyError.response?.status
  if (status === 402) {
    return true
  }

  const code = typeof anyError.code === "string" ? anyError.code.toUpperCase() : ""
  const networkCodes = new Set([
    "ECONNRESET",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "ENOTFOUND",
    "EAI_AGAIN",
    "ENETUNREACH",
    "EHOSTUNREACH",
    "ECONNABORTED",
  ])
  if (networkCodes.has(code)) {
    return true
  }

  const message = typeof anyError.message === "string" ? anyError.message.toLowerCase() : ""
  return message.includes("network error") || message.includes("socket hang up")
}

export class CircuitBreaker {
  private readonly models: string[]
  private readonly burnedModels = new Set<string>()
  private activeIndex = 0

  constructor(fallbackChain: string[]) {
    this.models = fallbackChain.map((model) => model.trim()).filter((model) => model.length > 0)
    this.skipBurnedModels()
  }

  getActiveModel(): string {
    const model = this.models[this.activeIndex]
    if (!model) {
      throw new AllModelsExhaustedError(this.models, this.getBurnedModels())
    }
    return model
  }

  getBurnedModels(): string[] {
    return Array.from(this.burnedModels)
  }

  markModelFailed(model: string): void {
    this.burnedModels.add(model)
    if (this.models[this.activeIndex] === model) {
      this.activeIndex += 1
      this.skipBurnedModels()
    }
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    while (true) {
      const activeModel = this.models[this.activeIndex]
      if (!activeModel) {
        throw new AllModelsExhaustedError(this.models, this.getBurnedModels())
      }

      try {
        return await fn()
      } catch (error) {
        if (!isRecoverableError(error)) {
          throw error
        }

        this.markModelFailed(activeModel)
        if (!this.models[this.activeIndex]) {
          throw new AllModelsExhaustedError(this.models, this.getBurnedModels(), error)
        }
      }
    }
  }

  private skipBurnedModels(): void {
    while (this.models[this.activeIndex] && this.burnedModels.has(this.models[this.activeIndex])) {
      this.activeIndex += 1
    }
  }
}
