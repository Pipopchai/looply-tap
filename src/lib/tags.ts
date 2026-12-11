/** Tag codes are 8 characters from an alphabet without look-alikes (no 0/O, 1/I/L). */
export const TAG_CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/

/** Base URL written on tags. Set VITE_TAG_BASE_URL to the real domain before writing tags for sale. */
export const tagBaseUrl = (): string =>
  ((import.meta.env.VITE_TAG_BASE_URL as string | undefined) || location.origin).replace(/\/+$/, '')

export const tagUrl = (tagCode: string): string => `${tagBaseUrl()}/t/${tagCode}`

/** Pulls the tag code out of a URL or path such as https://tap.example/t/AB23CD45. */
export const tagCodeFromUrl = (value: string): string | null => {
  const m = /\/t\/([A-Za-z0-9]{8})(?:[/?#]|$)/.exec(value)
  const code = m ? m[1].toUpperCase() : null
  return code && TAG_CODE_RE.test(code) ? code : null
}
