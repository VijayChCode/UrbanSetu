/**
 * Zero-dependency EIP-191 (personal_sign) Ethereum signature verification using
 * pure-JS Keccak-256 and secp256k1 BigInt elliptic curve recovery.
 */

const KECCAK_ROUNDS = 24;
const KECCAK_RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_ROTC = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14,
  27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];
const KECCAK_PILN = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4,
  15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];
const MASK64 = 0xffffffffffffffffn;

const rotl64 = (x, n) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64);

function keccakF(st) {
  const bc = new Array(5);
  for (let round = 0; round < KECCAK_ROUNDS; round++) {
    for (let i = 0; i < 5; i++) {
      bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
    }
    for (let i = 0; i < 5; i++) {
      const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5) {
        st[j + i] ^= t;
      }
    }
    let t = st[1];
    for (let i = 0; i < 24; i++) {
      const j = KECCAK_PILN[i];
      bc[0] = st[j];
      st[j] = rotl64(t, KECCAK_ROTC[i]);
      t = bc[0];
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i++) bc[i] = st[j + i];
      for (let i = 0; i < 5; i++) {
        st[j + i] ^= (~bc[(i + 1) % 5] & MASK64) & bc[(i + 2) % 5];
      }
    }
    st[0] ^= KECCAK_RC[round];
  }
}

export function keccak256(input) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const rate = 136; // 1088 bits for Keccak-256
  const st = new Array(25).fill(0n);

  let offset = 0;
  while (bytes.length - offset >= rate) {
    for (let i = 0; i < rate / 8; i++) {
      const pos = offset + i * 8;
      let lane = 0n;
      for (let b = 0; b < 8; b++) {
        lane |= BigInt(bytes[pos + b]) << BigInt(8 * b);
      }
      st[i] ^= lane;
    }
    keccakF(st);
    offset += rate;
  }

  const block = Buffer.alloc(rate);
  bytes.copy(block, 0, offset);
  block[bytes.length - offset] ^= 0x01;
  block[rate - 1] ^= 0x80;

  for (let i = 0; i < rate / 8; i++) {
    let lane = 0n;
    for (let b = 0; b < 8; b++) {
      lane |= BigInt(block[i * 8 + b]) << BigInt(8 * b);
    }
    st[i] ^= lane;
  }
  keccakF(st);

  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i++) {
    let lane = st[i];
    for (let b = 0; b < 8; b++) {
      out[i * 8 + b] = Number((lane >> BigInt(8 * b)) & 0xffn);
    }
  }
  return out;
}

// secp256k1 domain parameters
const SECP256K1_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP256K1_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const SECP256K1_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

const mod = (a, m) => ((a % m) + m) % m;

function modPow(base, exp, m) {
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % m;
    b = (b * b) % m;
    e >>= 1n;
  }
  return result;
}

function modInv(a, m) {
  let [t, newT] = [0n, 1n];
  let [r, newR] = [m, mod(a, m)];
  while (newR !== 0n) {
    const q = r / newR;
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1n) throw new Error('Not invertible');
  return t < 0n ? t + m : t;
}

function pointAdd(P, Q) {
  if (!P) return Q;
  if (!Q) return P;
  if (P[0] === Q[0]) {
    if (P[1] !== Q[1]) return null;
    if (P[1] === 0n) return null;
    const lam = mod((3n * P[0] * P[0]) * modInv(2n * P[1], SECP256K1_P), SECP256K1_P);
    const rx = mod(lam * lam - 2n * P[0], SECP256K1_P);
    const ry = mod(lam * (P[0] - rx) - P[1], SECP256K1_P);
    return [rx, ry];
  }
  const lam = mod((Q[1] - P[1]) * modInv(Q[0] - P[0], SECP256K1_P), SECP256K1_P);
  const rx = mod(lam * lam - P[0] - Q[0], SECP256K1_P);
  const ry = mod(lam * (P[0] - rx) - P[1], SECP256K1_P);
  return [rx, ry];
}

function pointMul(k, P) {
  let result = null;
  let addend = P;
  let scalar = mod(k, SECP256K1_N);
  while (scalar > 0n) {
    if (scalar & 1n) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    scalar >>= 1n;
  }
  return result;
}

/**
 * Recovers the Ethereum address (lowercase 0x...) that signed a UTF-8 message via EIP-191 personal_sign.
 * Returns null if the signature is malformed or invalid.
 */
export function recoverPersonalMessageSigner(message, signature) {
  try {
    if (typeof message !== 'string' || typeof signature !== 'string') return null;
    const cleanSig = signature.startsWith('0x') ? signature.slice(2) : signature;
    if (!/^[0-9a-fA-F]{130}$/.test(cleanSig)) return null;

    const r = BigInt('0x' + cleanSig.slice(0, 64));
    const s = BigInt('0x' + cleanSig.slice(64, 128));
    let v = parseInt(cleanSig.slice(128, 130), 16);
    if (v >= 27) v -= 27;
    if (v < 0 || v > 3) return null;
    if (r <= 0n || r >= SECP256K1_N || s <= 0n || s >= SECP256K1_N) return null;

    const msgBytes = Buffer.from(message, 'utf8');
    const prefix = Buffer.from(`\x19Ethereum Signed Message:\n${msgBytes.length}`, 'utf8');
    const digest = keccak256(Buffer.concat([prefix, msgBytes]));
    const z = BigInt('0x' + digest.toString('hex'));

    const x = r + (v >= 2 ? SECP256K1_N : 0n);
    if (x >= SECP256K1_P) return null;

    const ySquared = mod(modPow(x, 3n, SECP256K1_P) + 7n, SECP256K1_P);
    let y = modPow(ySquared, (SECP256K1_P + 1n) / 4n, SECP256K1_P);
    if (mod(y * y, SECP256K1_P) !== ySquared) return null;
    if ((y & 1n) !== BigInt(v & 1)) {
      y = SECP256K1_P - y;
    }

    const rInv = modInv(r, SECP256K1_N);
    const u1 = mod(-z * rInv, SECP256K1_N);
    const u2 = mod(s * rInv, SECP256K1_N);

    const Q = pointAdd(pointMul(u1, [SECP256K1_GX, SECP256K1_GY]), pointMul(u2, [x, y]));
    if (!Q) return null;

    const pubHex = Q[0].toString(16).padStart(64, '0') + Q[1].toString(16).padStart(64, '0');
    const addrHash = keccak256(Buffer.from(pubHex, 'hex')).toString('hex');
    return '0x' + addrHash.slice(-40).toLowerCase();
  } catch {
    return null;
  }
}

export function isValidEthereumAddress(address) {
  return typeof address === 'string' && /^0x[0-9a-fA-F]{40}$/.test(address);
}
