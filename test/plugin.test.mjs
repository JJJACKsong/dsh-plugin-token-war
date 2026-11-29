import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { apply as hostApply } from '../lib/index.js'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')

test('Host 半为空壳 apply() 且 package/cordis/locale 元数据齐全', () => {
  assert.equal(hostApply(), undefined)
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'dsh-plugin-token-war')
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.equal(pkg.dsh?.client?.immediately, true)
  assert.ok(pkg.exports['./client'])
  assert.ok(pkg.exports['./icon'])

  const patch = readFileSync(join(root, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /dsh-token-war/)

  for (const locale of ['zh', 'en']) {
    const data = JSON.parse(readFileSync(join(root, 'locale', locale + '.json'), 'utf8'))
    assert.ok(data.title && data.description, `${locale}.json title & description present`)
  }
})

test('lib/game.js 纯函数内核不依赖浏览器或网络全局对象', () => {
  const gameSource = readFileSync(join(root, 'lib', 'game.js'), 'utf8')
  assert.doesNotMatch(gameSource, /\b(window|document|localStorage|XMLHttpRequest|AudioContext)\b|\bfetch\s*\(/)
})

test('lib/client.js 在最小模块加载器桩下注册并正确清理双槽位', () => {
  const source = readFileSync(join(root, 'lib', 'client.js'), 'utf8')
  let entry = null
  vm.runInNewContext(source, {
    window: { __ModuleLoader__: { load(def) { entry = def } } },
  })
  assert.equal(entry?.id, 'dsh-plugin-token-war')
  const plugin = entry.factory((name) => {
    assert.equal(name, 'react')
    return {
      createElement: (...args) => args,
      useRef: () => ({ current: null }),
      useEffect: () => {},
    }
  })
  assert.ok(Array.isArray(plugin.inject) && plugin.inject.includes('slots'))

  const registered = []
  const disposers = []
  let disposed = 0
  plugin.apply({
    effect(fn) { disposers.push(fn()) },
    slots: {
      inject(_name, fn) { return fn() },
      register(meta, component) {
        registered.push(meta)
        assert.equal(typeof component, 'function')
        return () => { disposed += 1 }
      },
    },
  })
  assert.equal(registered.length, 2)
  assert.equal(registered[0].id, 'dsh-token-war')
  assert.equal(registered[1].key, 'dsh-token-war')
  for (const dispose of disposers) dispose()
  assert.equal(disposed, 2)
})
