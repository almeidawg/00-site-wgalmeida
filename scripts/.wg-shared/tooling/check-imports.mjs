#!/usr/bin/env node
import fs from 'fs'
import path from 'path'
import { parse } from '@babel/parser'

const rootDir = process.cwd()
const srcDir = path.join(rootDir, 'src')

if (!fs.existsSync(srcDir)) {
  console.error('src/ nao encontrado no diretorio atual.')
  process.exit(1)
}

const SOURCE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const RESOLVE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.scss', '.sass', '.less', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.ico']

// Parse source syntax rather than matching import-like text inside fixtures or comments.
function extractImports(content, filename) {
  const extension = path.extname(filename);
  const plugins = [];
  if (extension === '.ts' || extension === '.tsx') plugins.push('typescript');
  if (extension !== '.ts') plugins.push('jsx');
  const ast = parse(content, { sourceType: 'unambiguous', plugins, createImportExpressions: true });
  const imports = [];
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'].includes(node.type) && node.source?.type === 'StringLiteral') imports.push(node.source.value);
    if (node.type === 'CallExpression' && node.callee?.type === 'Import' && node.arguments?.[0]?.type === 'StringLiteral') imports.push(node.arguments[0].value);
    for (const [key, child] of Object.entries(node)) {
      if (!['loc','start','end','leadingComments','trailingComments','innerComments','comments','tokens','extra'].includes(key)) visit(child);
    }
  }
  visit(ast.program);
  return imports;
}

function toPosix(p) {
  return p.replace(/\\/g, '/')
}

function readDirExact(dir, segment) {
  try {
    const entries = fs.readdirSync(dir)
    return entries.includes(segment)
  } catch {
    return false
  }
}

function existsWithExactCase(targetPath) {
  const normalized = path.normalize(targetPath)
  const parsed = path.parse(normalized)
  let current = parsed.root

  const rest = normalized.slice(parsed.root.length)
  const parts = rest.split(path.sep).filter(Boolean)

  for (const part of parts) {
    if (!readDirExact(current || parsed.root, part)) return false
    current = path.join(current || parsed.root, part)
  }

  return fs.existsSync(normalized)
}

function isSourceFile(file) {
  return SOURCE_EXTENSIONS.has(path.extname(file))
}

function shouldSkipFile(relPath) {
  const p = toPosix(relPath)
  if (p.includes('/node_modules/')) return true
  if (p.includes('/dist/')) return true
  if (p.includes('/build/')) return true
  if (p.includes('/coverage/')) return true
  if (p.includes('/__deprecated/')) return true
  return false
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(abs, out)
    } else if (entry.isFile() && isSourceFile(abs)) {
      out.push(abs)
    }
  }
  return out
}

function candidatePaths(baseNoExt) {
  const out = []
  out.push(baseNoExt)
  for (const ext of RESOLVE_EXTENSIONS) out.push(`${baseNoExt}${ext}`)
  for (const ext of RESOLVE_EXTENSIONS) out.push(path.join(baseNoExt, `index${ext}`))
  return out
}

function resolveImport(fromFile, spec) {
  if (!spec) return null
  if (!(spec.startsWith('@/') || spec.startsWith('./') || spec.startsWith('../'))) {
    return { skip: true }
  }

  let base
  if (spec.startsWith('@/')) {
    base = path.join(srcDir, spec.slice(2))
  } else {
    base = path.resolve(path.dirname(fromFile), spec)
  }

  const candidates = candidatePaths(base)
  for (const c of candidates) {
    if (fs.existsSync(c)) {
      return { resolved: c, exactCase: existsWithExactCase(c) }
    }
  }

  return { resolved: null, exactCase: false }
}

const files = walk(srcDir)
const issues = []

for (const file of files) {
  const rel = toPosix(path.relative(rootDir, file))
  if (shouldSkipFile(rel)) continue

  const content = fs.readFileSync(file, 'utf8')
  let specs;
  try { specs = extractImports(content, file); }
  catch (error) {
    issues.push({ type: 'parse', file: rel, spec: String(error.message) });
    continue;
  }
  for (const spec of specs) {
    const result = resolveImport(file, spec)
    if (!result || result.skip) continue

    if (!result.resolved) {
      issues.push({ type: 'missing', file: rel, spec })
      continue
    }

    if (!result.exactCase) {
      issues.push({ type: 'case', file: rel, spec, resolved: toPosix(path.relative(rootDir, result.resolved)) })
    }
  }
}

if (issues.length > 0) {
  console.error(`\nERRO: imports invalidos detectados (${issues.length})\n`)
  for (const issue of issues) {
    if (issue.type === 'parse') {
      console.error(`- [PARSE] ${issue.file} -> ${issue.spec}`)
    } else if (issue.type === 'missing') {
      console.error(`- [MISSING] ${issue.file} -> ${issue.spec}`)
    } else {
      console.error(`- [CASE] ${issue.file} -> ${issue.spec} (resolvido: ${issue.resolved})`)
    }
  }
  process.exit(1)
}

console.log('\nCheck imports: OK\n')
