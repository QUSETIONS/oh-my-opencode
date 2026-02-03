import { describe, expect, test, beforeEach } from "bun:test"
import { _resetForTesting, burnModel, clearSession, getBurnedModels } from "./circuit-breaker-state"

describe("circuit-breaker-state", () => {
  beforeEach(() => {
    _resetForTesting()
  })

  test("getBurnedModels returns a stable set per session", () => {
    // given
    const sessionID = "session-1"

    // when
    const first = getBurnedModels(sessionID)
    const second = getBurnedModels(sessionID)

    // then
    expect(first).toBe(second)
    expect(first.size).toBe(0)
  })

  test("burnModel records burned models", () => {
    // given
    const sessionID = "session-1"

    // when
    burnModel(sessionID, "openai/gpt-5.2")
    burnModel(sessionID, "anthropic/claude-opus-4-5")

    // then
    const burned = getBurnedModels(sessionID)
    expect(burned.has("openai/gpt-5.2")).toBe(true)
    expect(burned.has("anthropic/claude-opus-4-5")).toBe(true)
  })

  test("clearSession removes stored models", () => {
    // given
    const sessionID = "session-1"
    burnModel(sessionID, "openai/gpt-5.2")

    // when
    clearSession(sessionID)

    // then
    const burned = getBurnedModels(sessionID)
    expect(burned.size).toBe(0)
  })
})
