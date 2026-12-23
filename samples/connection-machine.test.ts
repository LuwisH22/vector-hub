import { describe, expect, it } from 'vitest'
import {
  connectionReducer,
  CONNECTING_GRACE_MS,
  INITIAL_CONNECTION,
  isWorthShowing,
  type ConnectionEvent,
  type ConnectionState,
} from './connection-machine'

/**
 * What the application believes about its connection.
 *
 * The six states are six different answers to "can I send this yet", so what
 * is protected here is that each one is reached for the right reason and left
 * for the right reason — and that a recovered session never shows a stale
 * attempt count from the outage before last.
 */

function run(events: ConnectionEvent[], from: ConnectionState = INITIAL_CONNECTION) {
  return events.reduce((state, event) => connectionReducer(state, event, 1_000), from)
}

const connected = run([{ type: 'channel-subscribed', channels: 3 }])

describe('the machine', () => {
  it('starts out connecting, and a first subscription is simply connected', () => {
    expect(INITIAL_CONNECTION.phase).toBe('connecting')
    // No outage happened, so there is nothing to announce.
    expect(connected.phase).toBe('connected')
    expect(connected.attempt).toBe(0)
  })

  it('counts attempts as channels drop, and never from zero', () => {
    const first = connectionReducer(connected, { type: 'channel-lost' })
    expect(first.phase).toBe('reconnecting')
    expect(first.attempt).toBe(1)

    const second = connectionReducer(first, { type: 'channel-lost' })
    expect(second.phase).toBe('reconnecting')
    expect(second.attempt).toBe(2)
  })

  it('resets the attempt count the moment a connection is established', () => {
    const lost = run([{ type: 'channel-lost' }, { type: 'channel-lost' }], connected)
    expect(lost.attempt).toBe(2)

    const back = connectionReducer(lost, { type: 'channel-subscribed', channels: 3 })
    // The regression this guards: a recovered session showing "attempt 2".
    expect(back.attempt).toBe(0)
    expect(back.phase).toBe('recovered')
  })

  it('keeps offline distinct from reconnecting, and lets nothing paint over it', () => {
    const off = connectionReducer(connected, { type: 'browser-offline' })
    expect(off.phase).toBe('offline')

    // A socket event arriving late must not claim the network is back.
    const late = connectionReducer(off, { type: 'channel-lost' })
    expect(late.phase).toBe('offline')
    expect(late.attempt).toBe(0)
  })

  it('does not flicker a banner for ordinary channel churn', () => {
    // Rejoining a channel while everything is fine is not news.
    const noise = connectionReducer(connected, { type: 'resubscribing', channels: 2 })
    expect(noise).toBe(connected)
  })

  it('treats a slept window as a disruption to catch up from', () => {
    const woke = connectionReducer(connected, { type: 'woke', sleptMs: 8_000_000 }, 10_000_000)
    expect(woke.phase).toBe('reconnecting')
    expect(woke.disruptedSince).toBe(2_000_000)
  })

  it('leaves recovered only when the recovery has elapsed', () => {
    const recovered = run(
      [{ type: 'channel-lost' }, { type: 'channel-subscribed', channels: 3 }],
      connected,
    )
    expect(recovered.phase).toBe('recovered')

    const settled = connectionReducer(recovered, { type: 'recovery-elapsed' })
    expect(settled.phase).toBe('connected')
    expect(settled.disruptedSince).toBeNull()
  })
})

describe('the required sequences', () => {
  it('connected → reconnecting → resubscribing → recovered → connected', () => {
    let state = connected
    expect(state.phase).toBe('connected')

    state = connectionReducer(state, { type: 'channel-lost' })
    expect(state.phase).toBe('reconnecting')
    expect(state.attempt).toBe(1)

    state = connectionReducer(state, { type: 'resubscribing', channels: 6 })
    expect(state.phase).toBe('resubscribing')
    expect(state.channels).toBe(6)

    state = connectionReducer(state, { type: 'channel-subscribed', channels: 6 })
    expect(state.phase).toBe('recovered')

    state = connectionReducer(state, { type: 'recovery-elapsed' })
    expect(state.phase).toBe('connected')
    expect(state.attempt).toBe(0)
  })

  it('connected → offline → reconnecting → recovered → connected', () => {
    let state = connected

    state = connectionReducer(state, { type: 'browser-offline' })
    expect(state.phase).toBe('offline')

    state = connectionReducer(state, { type: 'browser-online' })
    expect(state.phase).toBe('reconnecting')
    expect(state.attempt).toBe(1)

    state = connectionReducer(state, { type: 'channel-subscribed', channels: 3 })
    expect(state.phase).toBe('recovered')

    state = connectionReducer(state, { type: 'recovery-elapsed' })
    expect(state.phase).toBe('connected')
    expect(state.attempt).toBe(0)
  })
})

describe('what is worth showing', () => {
  it('says nothing while connected', () => {
    expect(isWorthShowing(connected, 10_000)).toBe(false)
  })

  it('holds a first connection quiet for two seconds', () => {
    expect(isWorthShowing(INITIAL_CONNECTION, 500)).toBe(false)
    expect(isWorthShowing(INITIAL_CONNECTION, CONNECTING_GRACE_MS)).toBe(true)
  })

  it('always shows a disruption', () => {
    for (const phase of ['offline', 'reconnecting', 'resubscribing', 'recovered'] as const) {
      expect(isWorthShowing({ ...connected, phase }, 0)).toBe(true)
    }
  })
})
