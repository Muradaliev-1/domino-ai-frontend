// Ü3 profil ve arkadaşlar penceresi (ana menüden). Hesap yoksa ad sorup misafir hesabı açar; varsa adı, arkadaş
// kodunu (paylaşılır), kodla arkadaş eklemeyi ve arkadaş listesini gösterir. Sunucu: account.ts.

import { AccountError, type Account, type Profile } from './account'
import { t, type Key } from './i18n'

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  parent.appendChild(el)
  return el
}

const ERR: Record<string, Key> = {
  name_invalid: 'acct.err.name', friend_not_found: 'acct.err.notFound', friend_self: 'acct.err.self',
  friends_full: 'acct.err.full', offline: 'acct.err.offline',
}
const errText = (e: unknown) => t(ERR[e instanceof AccountError ? e.code : ''] ?? 'acct.err.generic')

export class AccountDialog {
  el: HTMLElement
  private body: HTMLElement
  private me: Profile | null = null
  private busy = false

  constructor(parent: HTMLElement, private acct: Account, private suggestName: () => string, private onProfile: (p: Profile) => void) {
    this.el = h('div', 'acct', parent)
    this.el.setAttribute('role', 'dialog')
    this.el.setAttribute('aria-modal', 'true')
    const card = h('div', 'card rulescard', this.el)
    const top = h('div', 'rulestop', card)
    h('h2', '', top, t('acct.title'))
    const close = h('button', 'rulesclose', top, '✕')
    close.type = 'button'
    close.setAttribute('aria-label', t('rules.close'))
    close.addEventListener('click', () => this.close())
    this.body = h('div', 'rulesbody acctbody', card)
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.close() })
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.el.classList.contains('show')) this.close() })
  }

  async open() {
    this.el.classList.add('show')
    this.status(t('acct.loading'))
    try {
      this.me = await this.acct.me()
      if (this.me) this.onProfile(this.me)
      await this.render()
    } catch (e) {
      this.status(errText(e), true)
    }
  }

  close() {
    this.el.classList.remove('show')
  }

  private status(text: string, err = false) {
    this.body.replaceChildren()
    h('p', err ? 'err' : 'muted', this.body, text)
  }

  /** düğmeyi işlem süresince kilitle, hatayı satıra yaz */
  private async run(errLine: HTMLElement, f: () => Promise<void>) {
    if (this.busy) return
    this.busy = true
    errLine.textContent = ''
    try { await f() } catch (e) { errLine.textContent = errText(e) } finally { this.busy = false }
  }

  private async render() {
    const b = this.body
    if (!this.me) {
      b.replaceChildren()
      h('p', 'muted', b, t('acct.intro'))
      const name = h('input', 'name acctname', b)
      name.maxLength = 20
      name.placeholder = t('lobby.name')
      name.value = this.suggestName()
      const go = h('button', 'primary acctcreate', b, t('acct.create'))
      go.type = 'button'
      const err = h('p', 'err', b)
      go.addEventListener('click', () => this.run(err, async () => {
        this.me = await this.acct.create(name.value.trim())
        this.onProfile(this.me)
        await this.render()
      }))
      return
    }
    const friends = await this.acct.friends()
    b.replaceChildren()
    const me = h('div', 'acctme', b)
    h('div', 'acctmyname', me, this.me.name)
    h('div', 'glabel', me, t('acct.myCode'))
    const codeRow = h('div', 'acctcoderow', me)
    h('span', 'acctcode', codeRow, this.me.friend_code)
    const copy = h('button', 'secondary acctcopy', codeRow, t('acct.copy'))
    copy.type = 'button'
    copy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(this.me!.friend_code); copy.textContent = t('acct.copied') } catch { /* izin yok */ }
    })
    h('p', 'tiny', me, t('acct.codeHelp'))
    h('div', 'glabel', b, t('acct.add'))
    const row = h('div', 'joinrow', b)
    const code = h('input', 'code acctadd', row)
    code.placeholder = t('acct.codePh')
    code.maxLength = 6
    code.autocapitalize = 'characters'
    code.setAttribute('autocomplete', 'off')
    code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })
    const add = h('button', 'secondary acctaddbtn', row, t('acct.addBtn'))
    add.type = 'button'
    const err = h('p', 'err', b)
    const doAdd = () => this.run(err, async () => {
      if (code.value.length < 6) throw new AccountError('friend_not_found')
      await this.acct.addFriend(code.value)
      await this.render()
    })
    add.addEventListener('click', doAdd)
    code.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); void doAdd() } })
    h('div', 'glabel', b, t('acct.friends', { n: friends.length }))
    const list = h('ul', 'acctlist', b)
    if (!friends.length) h('li', 'muted acctnone', list, t('acct.none'))
    for (const f of friends) {
      const li = h('li', 'acctfriend', list)
      li.dataset.code = f.friend_code
      h('span', 'fname', li, f.name)
      h('span', 'fcode', li, f.friend_code)
      const rm = h('button', 'rulesclose acctrm', li, '✕')
      rm.type = 'button'
      rm.setAttribute('aria-label', t('acct.remove', { name: f.name }))
      rm.addEventListener('click', () => this.run(err, async () => {
        if (!window.confirm(t('acct.removeAsk', { name: f.name }))) return
        await this.acct.removeFriend(f.friend_code)
        await this.render()
      }))
    }
  }
}
