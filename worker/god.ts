// The owner's unlimited rolls. The Worker holds only a SHA-256 of the code (the secret GOD_HASH), never the code, and the code
// is in no file of this repository, because the repository is public. Without the secret set, nothing here ever says yes.

/** True when `presented` hashes to `hashHex`. Compares every character, so the time does not show how many matched. */
export async function isGod(presented: string | null, hashHex: string | undefined): Promise<boolean> {
  if (!presented || presented.length > 64 || !hashHex || !/^[0-9a-f]{64}$/.test(hashHex)) return false;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(presented)));
  const hex = [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= hex.charCodeAt(i) ^ hashHex.charCodeAt(i);
  return diff === 0;
}
