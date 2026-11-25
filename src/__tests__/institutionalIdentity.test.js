import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC_ROOT = path.resolve(process.cwd(), 'src')

function read(relativePath) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8')
}

function collectPublicSourceFiles(dir = SRC_ROOT) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') return []
      return collectPublicSourceFiles(absolute)
    }
    if (!/\.(?:js|jsx|json|md)$/i.test(entry.name)) return []
    return [absolute]
  })
}

describe('identidade institucional publica', () => {
  it('usa WG/Build.tech como nome publico canonico, sem grafias legadas', () => {
    const offenders = collectPublicSourceFiles()
      .filter((file) => {
        const content = fs.readFileSync(file, 'utf8')
        return content.includes('WG_Build.tech') || content.includes('WG Build.tech')
      })
      .map((file) => path.relative(process.cwd(), file).replaceAll('\\', '/'))

    expect(offenders).toEqual([])
  }, 15000)

  it('reserva a vitrine digital de navegacao ao hostname canonico Build.tech', () => {
    const header = read('src/components/layout/Header.jsx')
    const footer = read('src/components/layout/Footer.jsx')
    for (const source of [header, footer]) {
      expect(source).toContain('window.location.hostname === new URL(PRODUCT_URLS.buildtech).hostname')
      expect(source).toContain('{isBuildTechHost && (')
    }
    expect(header).toContain("...(isBuildTechHost ? [{label: 'WG/Build.tech'")
    for (const unit of ['/arquitetura', '/engenharia', '/marcenaria']) {
      expect(header).toContain("path: '" + unit + "'")
    }
    expect(footer).toContain("t('footer.wgEasyAccess')")
  })

  it('representa as tres unidades institucionais na Home, Sobre e A Marca', () => {
    const home = read('src/pages/Home.jsx')
    const about = read('src/pages/About.jsx')

    const brand = read('src/pages/AMarca.jsx')
    expect(home).not.toContain('/Logos/logo-wg-buildtech-nucleo.webp')
    expect(home).not.toContain("href: '/buildtech'")
    expect(home).toContain("value: '3'")
    expect(about).toContain("number: '3'")
    expect(about).not.toContain("number: '4'")
    expect(brand).not.toContain('/Logos/logo-wg-buildtech-nucleo.webp')
    for (const lang of ['pt-BR', 'en', 'es', 'fr', 'zh-CN']) {
      const locale = JSON.parse(read('src/i18n/locales/' + lang + '.json'))
      expect(locale.brandPage.nuclei.items).toHaveLength(3)
      expect(locale.brandPage.colors).toHaveLength(5)
      expect(JSON.stringify(locale.home.about)).not.toContain('WG/Build.tech')
      expect(JSON.stringify(locale.aboutPage.story)).not.toContain('WG/Build.tech')
      expect(JSON.stringify(locale.brandPage)).not.toContain('WG/Build.tech')
    }
  })

  it('nao publica pisos artificiais de clientes ou projetos', () => {
    const statsHook = read('src/hooks/useEstatisticasWG.js')
    const about = read('src/pages/About.jsx')

    expect(statsHook).not.toContain('clientesAtendidos: 400')
    expect(statsHook).not.toContain('Math.max(clientesAtendidos, 400)')
    expect(about).not.toContain("number: '400+'");
  })

  it('ancora a narrativa institucional em 2011 e tres unidades', () => {
    const pt = JSON.parse(read('src/i18n/locales/pt-BR.json'))
    const serialized = JSON.stringify(pt)

    expect(serialized).toContain('Desde 2011')
    expect(serialized).toContain('WG/Build.tech')
    expect(serialized).not.toContain('TrÃªs disciplinas')
    expect(pt.home.hero.title).toBe('Arquitetura · Engenharia · Marcenaria.')
    expect(pt.home.hero.support).not.toContain('WG/Build.tech')
  })

  it('faz o auditor de claims bloquear identidade e pisos numericos legados', () => {
    const auditor = read('tools/audit-public-claims.mjs')

    expect(auditor).toContain("label: 'identidade-legada'")
    expect(auditor).toContain("label: 'piso-artificial'")
    expect(auditor).toContain('480')
    expect(auditor).toContain('1\\.000')
  })

  it('mantem a documentacao operacional alinhada ao nome publico canonico', () => {
    const agents = read('AGENTS.md')
    const releaseRules = read('REGRAS-COMMIT-PUSH-DEPLOY.md')

    expect(agents).toContain('Nome publico oficial: `WG/Build.tech`.')
    expect(releaseRules).toContain('Nome publico oficial: `WG/Build.tech`.')
    expect(agents).not.toContain('Nome publico oficial: `WG_Build.tech`.')
    expect(releaseRules).not.toContain('Nome publico oficial: `WG_Build.tech`.')
  })

  it('publica William Almeida em rota propria com posicionamento aprovado e sem claims bloqueados', () => {
    const app = read('src/App.jsx')
    const william = read('src/pages/WilliamAlmeida.jsx')

    expect(app).toContain('path="/william-almeida"')
    expect(william).toContain('Founder, Operator & Builder')
    expect(william).toContain('Advisor Estratégico')
    expect(william).toContain('Desde 2011')
    expect(william).toContain('WG/Build.tech')
    expect(william).toContain('2025')
    expect(william).not.toContain('480+')
    expect(william).not.toContain('1.000+')
    expect(william).not.toContain('R$10M')
  })

  it('define William como Person/ProfilePage canonico e conecta autoria ao mesmo id', () => {
    const schema = read('src/data/schemaConfig.js')
    const seo = read('src/data/seoConfig.js')

    expect(schema).toContain('/william-almeida#person')
    expect(schema).toContain('ProfilePage')
    expect(schema).toContain('Advisor Estratégico')
    expect(schema).toContain('https://www.linkedin.com/in/wgalmeida/')
    expect(schema).not.toContain('CEO e Diretor de Arquitetura')
    expect(schema).not.toContain('WG_Build.tech')
    expect(seo).toContain('"/william-almeida"')
  })

  it('elimina o schema institucional legado de 2010 e idade dinamica do HTML base', () => {
    const indexHtml = read('index.html')

    expect(indexHtml).not.toContain('"foundingDate": "2010"')
    expect(indexHtml).not.toContain('há 15 anos')
    expect(indexHtml).toContain('"foundingDate": "2011"')
    expect(indexHtml).not.toContain('WG/Build.tech')
    expect(indexHtml).toContain('Arquitetura, Engenharia e Marcenaria')
  })
})