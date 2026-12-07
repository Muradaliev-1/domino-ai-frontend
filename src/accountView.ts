// Ü3 profil ve arkadaşlar penceresi (ana menüden). Hesap yoksa ad sorup misafir hesabı açar; varsa adı, arkadaş
// kodunu (paylaşılır), kodla arkadaş eklemeyi ve arkadaş listesini gösterir. Sunucu: account.ts.

import { AccountError, type Account, type Profile } from './account'
import { t, type Key } from './i18n'

/** canlı çevrimiçi kümesi (live.ts Live) */
export interface OnlineSource { online: Set<string>; merge(friends: Profile[]): void }
const NO_LIVE: OnlineSource = { online: new Set(), merge: () => undefined }

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (text !== undefined) el.textContent = text
  parent.appendChild(el)
  return el
}

const ERR: Record<string, Key> = {
  name_invalid: 'acct.err.name', friend_not_found: 'acct.err.notFound', friend_self: 'acct.err.self',
  friends_full: 'acct.err.full', offline: 'acct.err.offline', friend_offline: 'acct.err.friendOffline',
  no_table: 'acct.err.noTable', too_soon: 'acct.err.tooSoon', too_many: 'acct.err.tooMany',
}
const errText = (e: unknown) => t(ERR[e instanceof AccountError ? e.code : ''] ?? 'acct.err.generic')

export class AccountDialog {
  el: HTMLElement
  private body: HTMLElement
  private me: Profile | null = null
  private busy = false

  constructor(parent: HTMLElement, private acct: Account, private suggestName: () => string, private onProfile: (p: Profile) => void,
    private live: OnlineSource = NO_LIVE) {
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
    this.live.merge(friends)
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
      li.classList.toggle('on', this.live.online.has(f.friend_code))
      const dot = h('span', 'fdot', li)
      dot.title = t('acct.online')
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

  /** A-19: canlı bağlantıdan çevrimiçi arkadaşlar değişti */
  setOnline(codes: Set<string>) {
    for (const li of this.body.querySelectorAll<HTMLElement>('li.acctfriend')) li.classList.toggle('on', codes.has(li.dataset.code ?? ''))
  }
}

/** A-19: özel masanın lobisinde çevrimiçi arkadaşları "Çağır" düğmesiyle listeler (yalnız profil varsa). */
export class RoomFriends {
  private friends: Profile[] = []
  private called = new Set<string>()
  private err: HTMLElement | null = null

  constructor(private slot: HTMLElement, private acct: Account, private live: OnlineSource, private tableToken: () => string | null) {}

  /** masaya girince: arkadaş listesini yeniden al */
  async refresh() {
    this.called.clear()
    if (!this.acct.hasAccount()) { this.friends = []; this.render(); return }
    try { this.friends = await this.acct.friends() } catch { this.friends = [] }
    this.live.merge(this.friends)
    this.render()
  }

  render() {
    const box = this.slot
    box.replaceChildren()
    if (!this.acct.hasAccount() || !this.friends.length) return
    const on = this.live.online
    h('div', 'glabel', box, t('room.friends'))
    const list = h('ul', 'acctlist', box)
    const live = this.friends.filter((f) => on.has(f.friend_code))
    if (!live.length) h('li', 'muted acctnone', list, t('room.noOnline'))
    for (const f of live) {
      const li = h('li', 'acctfriend on', list)
      li.dataset.code = f.friend_code
      h('span', 'fdot', li)
      h('span', 'fname', li, f.name)
      const done = this.called.has(f.friend_code)
      const b = h('button', 'secondary callbtn', li, done ? t('room.called') : t('room.call'))
      b.type = 'button'
      b.disabled = done
      b.addEventListener('click', async () => {
        const tok = this.tableToken()
        if (!tok) return
        b.disabled = true
        if (this.err) this.err.textContent = ''
        try {
          await this.acct.invite(f.friend_code, tok)
          this.called.add(f.friend_code)
          b.textContent = t('room.called')
        } catch (e) {
          b.disabled = false
          if (this.err) this.err.textContent = errText(e)
        }
      })
    }
    this.err = h('p', 'err', box)
  }
}

/** A-19: gelen çağrı (ana menüdeyken): "{ad} seni masasına çağırıyor · Katıl / Hayır" */
export class InviteToast {
  el: HTMLElement
  private text: HTMLElement
  private join: HTMLButtonElement
  private timer: ReturnType<typeof setTimeout> | undefined
  private onJoin: (() => void) | null = null

  constructor(parent: HTMLElement) {
    this.el = h('div', 'invitetoast', parent)
    this.el.setAttribute('role', 'alert')
    this.text = h('div', 'itext', this.el)
    const row = h('div', 'irow', this.el)
    this.join = h('button', 'primary ijoin', row, t('invite.join'))
    this.join.type = 'button'
    const no = h('button', 'secondary ino', row, t('invite.no'))
    no.type = 'button'
    this.join.addEventListener('click', () => { const f = this.onJoin; this.hide(); f?.() })
    no.addEventListener('click', () => this.hide())
  }

  show(from: string, onJoin: () => void) {
    this.text.textContent = t('invite.text', { name: from })
    this.onJoin = onJoin
    this.el.classList.add('show')
    clearTimeout(this.timer)
    this.timer = setTimeout(() => this.hide(), 60_000)
  }

  hide() {
    this.el.classList.remove('show')
    this.onJoin = null
    clearTimeout(this.timer)
  }
}
