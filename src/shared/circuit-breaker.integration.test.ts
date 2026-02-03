import { describe, expect, test, beforeEach } from "bun:test"
import { CircuitBreaker, AllModelsExhaustedError } from "./circuit-breaker"
import { _resetForTesting, burnModel, getBurnedModels } from "../features/circuit-breaker-state"

describe("circuit-breaker integration", () => {
  beforeEach(() => {
    _resetForTesting()
  })

  test("skips burned models before execution", async () => {
    // given
    const sessionID = "session-1"
    const chain = ["openai/gpt-5.2", "anthropic/claude-opus-4-5"]
    burnModel(sessionID, "openai/gpt-5.2")

    // when
    const filtered = chain.filter((model) => !getBurnedModels(sessionID).has(model))
    const breaker = new CircuitBreaker(filtered)
    const result = await breaker.execute(async () => {
      expect(breaker.getActiveModel()).toBe("anthropic/claude-opus-4-5")
      return "ok"
    })

    // then
    expect(result).toBe("ok")
  })

  test("throws when all models are burned", async () => {
    // given
    const sessionID = "session-1"
    const chain = ["openai/gpt-5.2", "anthropic/claude-opus-4-5"]
    burnModel(sessionID, "openai/gpt-5.2")
    burnModel(sessionID, "anthropic/claude-opus-4-5")

    // when
    const filtered = chain.filter((model) => !getBurnedModels(sessionID).has(model))

    // then
    const run = async () => {
      const breaker = new CircuitBreaker(filtered)
      await breaker.execute(async () => "ok")
    }

    await expect(run()).rejects.toBeInstanceOf(AllModelsExhaustedError)
  })
})
