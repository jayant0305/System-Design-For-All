// FNV-1a 32-bit hash — deterministic, dependency-free.
// The SAME function hashes servers and keys: that is the heart of consistent hashing.
export function hash32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h >>> 0;
}

export const RING_MAX = 0x100000000; // 2^32
