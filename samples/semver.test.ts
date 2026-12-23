import { describe, expect, it } from 'vitest'
import { compareVersions, isOlderThan, parseVersion } from './semver'

/**
 * The comparison that decides whether somebody is locked out of the app.
 *
 * Worth testing at this depth precisely because the consequence is that
 * severe: a wrong answer here either blocks an organization that is perfectly
 * up to date, or fails to block one running a version that is no
 * longer supported.
 */
describe('parseVersion', () => {
  it('reads the ordinary shape', () => {
    expect(parseVersion('1.2.3')).toEqual({ major: 1, minor: 2, patch: 3, prerelease: [] })
  })

  it('tolerates the v that git tags carry', () => {
    expect(parseVersion('v10.0.1')?.major).toBe(10)
  })

  it('splits a prerelease into its identifiers, numbers stayings numbers', () => {
    expect(parseVersion('1.0.0-rc.2')?.prerelease).toEqual(['rc', 2])
  })

  it('ignores build metadata, as the specification requires', () => {
    expect(parseVersion('1.0.0+20260915')).toEqual({
      major: 1,
      minor: 0,
      patch: 0,
      prerelease: [],
    })
  })

  it('returns null rather than guessing', () => {
    for (const bad of ['', '1', '1.2', 'next', '1.2.3.4', 'latest', '1.2.x']) {
      expect(parseVersion(bad), bad).toBeNull()
    }
  })
})

describe('compareVersions', () => {
  it('orders by major, then minor, then patch', () => {
    expect(compareVersions('1.0.0', '2.0.0')).toBe(-1)
    expect(compareVersions('1.2.0', '1.10.0')).toBe(-1)
    expect(compareVersions('1.0.9', '1.0.10')).toBe(-1)
    expect(compareVersions('2.0.0', '1.9.9')).toBe(1)
    expect(compareVersions('1.2.3', '1.2.3')).toBe(0)
  })

  it('sorts a prerelease below the release it precedes', () => {
    expect(compareVersions('1.2.0-rc.1', '1.2.0')).toBe(-1)
    expect(compareVersions('1.2.0', '1.2.0-rc.1')).toBe(1)
  })

  it('orders prereleases among themselves', () => {
    expect(compareVersions('1.0.0-alpha', '1.0.0-beta')).toBe(-1)
    expect(compareVersions('1.0.0-rc.1', '1.0.0-rc.2')).toBe(-1)
    // Fewer identifiers sorts lower when the shared ones are equal.
    expect(compareVersions('1.0.0-rc', '1.0.0-rc.1')).toBe(-1)
    // Numeric identifiers sort below alphanumeric ones.
    expect(compareVersions('1.0.0-1', '1.0.0-alpha')).toBe(-1)
  })

  it('says null rather than picking a side it cannot justify', () => {
    expect(compareVersions('nightly', '1.0.0')).toBeNull()
    expect(compareVersions('1.0.0', '')).toBeNull()
  })
})

describe('isOlderThan', () => {
  it('is true only when both parse and the first really is older', () => {
    expect(isOlderThan('1.0.0', '1.2.0')).toBe(true)
    expect(isOlderThan('1.2.0', '1.2.0')).toBe(false)
    expect(isOlderThan('1.3.0', '1.2.0')).toBe(false)
  })

  it('is false for anything it cannot read — an unknown version blocks nobody', () => {
    expect(isOlderThan('who knows', '1.2.0')).toBe(false)
    expect(isOlderThan('1.0.0', 'soon')).toBe(false)
  })
})
