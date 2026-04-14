import crypto from 'node:crypto'

const LICENSE_SECRET = 'performansepack-offline-v1'
const deviceId = String(process.argv[2] || '').trim().toLowerCase()
const tier = String(process.argv[3] || 'pro').trim().toLowerCase()

if (!deviceId) {
  console.error('Usage: node scripts/keygen.mjs <device-id> [tier]')
  process.exit(1)
}

const payload = {
  deviceId,
  tier,
  issuedAt: new Date().toISOString(),
}

const signature = crypto
  .createHmac('sha256', LICENSE_SECRET)
  .update(JSON.stringify(payload))
  .digest('hex')
  .toUpperCase()

const tokenPayload = {
  ...payload,
  signature,
}

const encoded = Buffer.from(JSON.stringify(tokenPayload), 'utf8').toString('base64url')
const compactSignature = signature.slice(0, 8)
const licenseKey = `PP1-${deviceId.slice(0, 4).toUpperCase()}-${tier.slice(0, 3).toUpperCase()}.${compactSignature}.${encoded}`

console.log(licenseKey)
