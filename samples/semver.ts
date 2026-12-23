/**
 * Just enough semantic versioning to decide whether one build is older than
 * another.
 *
 * Deliberately not a dependency. The only question this app ever asks of a
 * version is "is the thing I am running older than the thing I am being told
 * about", and the answer decides whether somebody is shown a dialog they
 * cannot dismiss. That is a small enough surface, and a serious enough
 * consequence, to be worth reading in full and testing directly.
 *
 * Supports `major.minor.patch` with an optional `-prerelease` and an optional
 * `+build`. Build metadata is ignored in comparisons, as the specification
 * requires. A prerelease sorts *below* the release it precedes, so `1.2.0-rc.1`
 * is older than `1.2.0` — which is what keeps a release candidate from being
 * mistaken for the release when a minimum supported version is enforced.
 */

export interface SemanticVersion {
  major: number
  minor: number
  patch: number
  /** Dot-separated identifiers, empty for a final release. */
  prerelease: readonly (string | number)[]
}

const PATTERN =
  /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

/** Returns null rather than throwing: unparseable input is a fact, not a crash. */
export function parseVersion(input: string): SemanticVersion | null {
  const match = PATTERN.exec(input.trim())
  if (!match) return null

  const [, major, minor, patch, prerelease] = match
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease:
      prerelease === undefined
        ? []
        : prerelease.split('.').map((part) => (/^\d+$/.test(part) ? Number(part) : part)),
  }
}

function comparePrerelease(
  a: readonly (string | number)[],
  b: readonly (string | number)[],
): number {
  // A release outranks any prerelease of the same numbers; two releases tie.
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1

  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const left = a[index]
    const right = b[index]
    // Fewer identifiers sorts lower when everything before them was equal.
    if (left === undefined) return -1
    if (right === undefined) return 1
    if (left === right) continue

    const leftIsNumber = typeof left === 'number'
    const rightIsNumber = typeof right === 'number'
    // Numeric identifiers always sort below alphanumeric ones.
    if (leftIsNumber && !rightIsNumber) return -1
    if (!leftIsNumber && rightIsNumber) return 1
    return leftIsNumber && rightIsNumber
      ? left - right
      : String(left) < String(right)
        ? -1
        : 1
  }
  return 0
}

/**
 * `-1` when `a` is older, `0` when equal, `1` when newer.
 *
 * Returns null when either side cannot be parsed, so callers have to decide
 * what an unknown version means rather than being handed a silent `false`.
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 | null {
  const left = parseVersion(a)
  const right = parseVersion(b)
  if (!left || !right) return null

  for (const key of ['major', 'minor', 'patch'] as const) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1
  }

  const prerelease = comparePrerelease(left.prerelease, right.prerelease)
  return prerelease === 0 ? 0 : prerelease < 0 ? -1 : 1
}

/** True only when both versions parse and `a` really is older than `b`. */
export function isOlderThan(a: string, b: string): boolean {
  return compareVersions(a, b) === -1
}
