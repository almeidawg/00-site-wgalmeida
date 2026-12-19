// Gate de build: VITE_* entra no bundle publico. A chave da WG Store so pode ser anon/publishable.
// Reprova service_role (ou qualquer JWT que nao seja anon) antes de o Vite embutir o valor.
import fs from 'node:fs'
import path from 'node:path'

const NAME = 'VITE_WG_STORE_PUBLIC_ANON_KEY'
const values = new Map()
for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  const full = path.resolve(process.cwd(), file)
  if (!fs.existsSync(full)) continue
  for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
    const m = line.match(new RegExp('^\\s*(?:export\\s+)?' + NAME + '\\s*=\\s*(.*)$'))
    if (m) values.set(file, m[1].trim().replace(/^["']|["']$/g, ''))
  }
}
if (process.env[NAME]) values.set('process.env', process.env[NAME])

let failed = false
for (const [origin, key] of values) {
  if (!key || /^sb_publishable_/.test(key)) continue
  let role = null
  try { role = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString('utf8')).role } catch { /* nao e JWT */ }
  if (/^sb_secret_/.test(key) || role !== 'anon') {
    console.error(`[wgstore-env] ${NAME} em ${origin} NAO e chave publica (role=${role ?? 'desconhecida'}). Build bloqueado.`)
    failed = true
  }
}
if (failed) process.exit(1)
console.log('[wgstore-env] chave publica da WG Store validada (' + values.size + ' origem).')
