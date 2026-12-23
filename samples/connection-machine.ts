/**
 * What the application believes about its connection, as a pure machine.
 *
 * There are six states, and the difference between them is not
 * decorative: "offline" means the browser has no network and a send will not
 * leave the building; "reconnecting" means the network is back and the socket
 * is not; "resubscribing" means the socket is back and the channels are being
 * rejoined, which is the window where unread counts jump. Telling a reader
 * "reconnecting" through all three is three different answers to the question
 * they are actually asking, which is *can I send this yet*.
 *
 * Kept pure and separate from React on purpose. The transitions are the part
 * worth being sure about, and a machine that needs a rendered tree and four
 * fake timers to answer "what happens if the socket drops twice" is a machine
 * nobody checks.
 *
 * There is exactly one of these. The browser's online/offline events, the
 * sleep-drift detector and the realtime channel's own lifecycle all feed this
 * same reducer — the hook is a reader, never a second opinion.
 */

export type ConnectionPhase =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'resubscribing'
  | 'recovered'
  | 'offline'

export interface ConnectionState {
  phase: ConnectionPhase
  /**
   * Which attempt this is, counting from 1.
   *
   * Reset the moment a connection is established, so a recovered session never
   * shows a stale count from the outage before last.
   */
  attempt: number
  /** How many channels are being rejoined, while `resubscribing`. */
  channels: number
  /** When the disruption began, so `recovered` can say what it caught up on. */
  disruptedSince: number | null
}

export const INITIAL_CONNECTION: ConnectionState = {
  phase: 'connecting',
  attempt: 0,
  channels: 0,
  disruptedSince: null,
}

export type ConnectionEvent =
  /** The browser says the network is gone. */
  | { type: 'browser-offline' }
  /** The browser says the network is back. */
  | { type: 'browser-online' }
  /** A realtime channel reported it is joined and streaming. */
  | { type: 'channel-subscribed'; channels: number }
  /** A realtime channel dropped, errored or timed out. */
  | { type: 'channel-lost' }
  /** Channels are being rejoined after a disruption. */
  | { type: 'resubscribing'; channels: number }
  /** The transient "back online" banner has had its moment. */
  | { type: 'recovery-elapsed' }
  /** The window woke from sleep: everything is suspect until it re-reads. */
  | { type: 'woke'; sleptMs: number }

/**
 * A connection that is not established, for whatever reason.
 *
 * `offline` outranks everything: no amount of channel activity makes a
 * disconnected browser connected, and a socket event arriving late must not
 * paint over the fact that there is no network.
 */
function disrupted(phase: ConnectionPhase): boolean {
  return phase === 'reconnecting' || phase === 'resubscribing' || phase === 'offline'
}

export function connectionReducer(
  state: ConnectionState,
  event: ConnectionEvent,
  now = Date.now(),
): ConnectionState {
  switch (event.type) {
    case 'browser-offline':
      // The one state a socket event cannot argue with.
      return {
        phase: 'offline',
        attempt: 0,
        channels: 0,
        disruptedSince: state.disruptedSince ?? now,
      }

    case 'browser-online':
      // Back on the network, not yet back on the socket. Attempt one.
      if (state.phase === 'connected' || state.phase === 'recovered') return state
      return {
        ...state,
        phase: 'reconnecting',
        attempt: Math.max(1, state.attempt),
        disruptedSince: state.disruptedSince ?? now,
      }

    case 'channel-lost':
      // Losing a channel while the browser is offline says nothing new; the
      // reader already knows, and counting attempts against a network that
      // does not exist would inflate the number for no reason.
      if (state.phase === 'offline') return state
      return {
        ...state,
        phase: 'reconnecting',
        attempt: state.attempt + 1,
        disruptedSince: state.disruptedSince ?? now,
      }

    case 'resubscribing':
      // Only meaningful as a step out of a disruption. Rejoining channels
      // during ordinary operation is not news and must not flicker a banner.
      if (!disrupted(state.phase)) return state
      return { ...state, phase: 'resubscribing', channels: event.channels }

    case 'channel-subscribed':
      // The first subscription of the session is simply "connected" — there
      // was no outage to recover from, so there is nothing to announce.
      if (state.disruptedSince === null) {
        return { phase: 'connected', attempt: 0, channels: event.channels, disruptedSince: null }
      }
      return {
        phase: 'recovered',
        attempt: 0,
        channels: event.channels,
        // Held until the banner has said its piece, so it can report how long
        // the gap was.
        disruptedSince: state.disruptedSince,
      }

    case 'recovery-elapsed':
      if (state.phase !== 'recovered') return state
      return { phase: 'connected', attempt: 0, channels: state.channels, disruptedSince: null }

    case 'woke':
      // A window that slept has a socket the server closed long ago and
      // queries that are hours stale. Treated as a disruption so the same
      // path that catches up after a dropped network catches up after a lid.
      return {
        ...state,
        phase: 'reconnecting',
        attempt: Math.max(1, state.attempt),
        disruptedSince: now - event.sleptMs,
      }
  }
}

/** How long the "back online" banner stays before it goes. */
export const RECOVERED_MS = 3000

/**
 * How long a first connection may take before it is worth mentioning.
 *
 * The app shows "Connecting to realtime…" only after two seconds, because a
 * banner that appears on every cold start for 300ms is noise that teaches
 * people to ignore the banner.
 */
export const CONNECTING_GRACE_MS = 2000

/** Whether this phase is worth putting on screen at all. */
export function isWorthShowing(state: ConnectionState, connectingFor: number): boolean {
  if (state.phase === 'connected') return false
  if (state.phase === 'connecting') return connectingFor >= CONNECTING_GRACE_MS
  return true
}
