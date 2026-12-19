export default function handler(req, res) {
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  // ?geo=1: pais do visitante pelo cabecalho da Vercel (sem servico externo, sem guardar IP).
  // Fica aqui para nao criar funcao nova (limite Hobby de 12 funcoes).
  if (String(req.url || '').includes('geo=1')) {
    const raw = String(req.headers['x-vercel-ip-country'] || '').toUpperCase()
    res.setHeader('Cache-Control', 'private, no-store')
    res.end(JSON.stringify({ country: /^[A-Z]{2}$/.test(raw) ? raw : null }))
    return
  }
  res.end(JSON.stringify({
    ok: true,
    service: 'site-wgalmeida',
    checkedAt: new Date().toISOString(),
  }))
}
