// Prints a JWT secret and a VAPID key pair for web push. Run: node scripts/generate-keys.mjs
import { createECDH, randomBytes } from 'node:crypto';
const ecdh = createECDH('prime256v1');
ecdh.generateKeys();
const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
console.log(`JWT_SECRET=${randomBytes(48).toString('base64url')}`);
console.log(`VAPID_PUBLIC_KEY=${b64url(ecdh.getPublicKey())}`);
console.log(`VAPID_PRIVATE_KEY=${b64url(ecdh.getPrivateKey())}`);
