/** A short, human-readable guess at what device a request came from, from its User-Agent string alone
 * — good enough for a security notification email ("a new device was added: iPhone/iPad") or an
 * auto-named quick-unlock credential, never meant to be a precise fingerprint. */
export function deviceLabelFromUA(ua: string): string {
  if (/ipad/i.test(ua)) return "iPad";
  if (/iphone/i.test(ua)) return "iPhone";
  if (/android/i.test(ua)) return "Android device";
  if (/macintosh|mac os x/i.test(ua)) return "Mac";
  if (/windows/i.test(ua)) return "Windows PC";
  if (/linux/i.test(ua)) return "Linux computer";
  return "A device";
}
