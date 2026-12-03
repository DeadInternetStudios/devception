// Who counts as "one network" for the five-rolls rule, and the name the counter is stored under.
// An IPv4 address is one network. An IPv6 address is its /64, because one home connection gets a whole /64
// and could otherwise hop between 2^64 addresses. The name is a hash, so no address is stored anywhere by us.

const SALT = 'devception-rolls-v1';

/** The first 64 bits of an IPv6 address as four groups, or null when it does not parse. */
function v6Prefix(ip: string): string | null {
  const bare = ip.split('%')[0].toLowerCase();
  const halves = bare.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  let groups: string[];
  if (halves.length === 1) {
    if (left.length !== 8) return null;
    groups = left;
  } else {
    const missing = 8 - left.length - right.length;
    if (missing < 1) return null;
    groups = [...left, ...Array<string>(missing).fill('0'), ...right];
  }
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.slice(0, 4).map((g) => g.padStart(4, '0')).join(':');
}

/** `203.0.113.7` stays as it is, `2001:db8:1:2:3:4:5:6` becomes `2001:0db8:0001:0002/64`. */
export function networkOf(ip: string): string {
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(':')) return ip;
  const p = v6Prefix(ip);
  return p ? `${p}/64` : ip;
}

/** The counter's name for a network: 32 hex characters of a salted SHA-256. */
export async function counterName(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${SALT}|${networkOf(ip)}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return [...digest.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
