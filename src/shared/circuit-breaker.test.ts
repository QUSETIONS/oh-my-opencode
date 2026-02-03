import { describe, expect, test } from "bun:test"
import { AllModelsExhaustedError, CircuitBreaker, isRecoverableError } from "./circuit-breaker"

describe("isRecoverableError", () => {
  test("returns true for 402 errors", () => {
    // given
    const error = { status: 402 }

    // when
    const result = isRecoverableError(error)

    // then
    expect(result).toBe(true)
  })

  test("returns true for network errors", () => {
    // given
    const error = { code: "ECONNRESET" }

    // when
    const result = isRecoverableError(error)

    // then
    expect(result).toBe(true)
  })

  test("returns false for non-recoverable errors", () => {
    // given
    const error = { status: 500 }

    // when
    const result = isRecoverableError(error)

    // then
    expect(result).toBe(false)
  })
})

describe("CircuitBreaker", () => {
  test("switches models on 402 errors", async () => {
    // given
    const breaker = new CircuitBreaker(["openai/gpt-5.2", "anthropic/claude-opus-4-5"])
    let attempt = 0

    // when
    const result = await breaker.execute(async () => {
      attempt += 1
      const model = breaker.getActiveModel()

      if (attempt === 1) {
        expect(model).toBe("openai/gpt-5.2")
        throw { status: 402 }
      }

      expect(model).toBe("anthropic/claude-opus-4-5")
      return "ok"
    })

    // then
    expect(result).toBe("ok")
    expect(breaker.getBurnedModels()).toEqual(["openai/gpt-5.2"])
  })

  test("switches models on network errors", async () => {
    // given
    const breaker = new CircuitBreaker(["openai/gpt-5.2", "anthropic/claude-opus-4-5"])
    let attempt = 0

    // when
    const result = await breaker.execute(async () => {
      attempt += 1
      const model = breaker.getActiveModel()

      if (attempt === 1) {
        expect(model).toBe("openai/gpt-5.2")
        throw { code: "ETIMEDOUT" }
      }

      expect(model).toBe("anthropic/claude-opus-4-5")
      return "ok"
    })

    // then
    expect(result).toBe("ok")
    expect(breaker.getBurnedModels()).toEqual(["openai/gpt-5.2"])
  })

  test("throws AllModelsExhaustedError when all models fail", async () => {
    // given
    const breaker = new CircuitBreaker(["openai/gpt-5.2", "anthropic/claude-opus-4-5"])

    // when
    const run = async () =>
      breaker.execute(async () => {
        throw { status: 402 }
      })

    // then
    await expect(run()).rejects.toBeInstanceOf(AllModelsExhaustedError)
    expect(breaker.getBurnedModels()).toEqual([
      "openai/gpt-5.2",
      "anthropic/claude-opus-4-5",
    ])
  })
})
