// Ü2 ses/titreşim: hangi sunucu mesajında hangi işaret (saf işlev, testli). Çalma ve titreşim sound.ts / main.ts'te.
// Kendi hamlem ve kendi çekişim mesaj beklemeden, tıklandığı anda çalınır (main.ts); burada yalnız başkalarınınki.

import { myTeam, type Model } from './model'
import type { ServerMsg } from './protocol'

export type Cue = 'place' | 'pass' | 'points' | 'draw' | 'turn' | 'win' | 'lose'

const myTurn = (m: Model) => m.legal.length > 0 && !m.roundOver

/** `prev` mesajdan önceki, `next` sonraki durum. */
export function cuesFor(prev: Model, next: Model, msg: ServerMsg): Cue[] {
  const out: Cue[] = []
  if (msg.type === 'agent_move' || msg.type === 'human_move') {
    const mine = msg.player === prev.me
    if (!mine) out.push(msg.move.is_pass ? 'pass' : 'place')
    if (!msg.move.is_pass && (msg.move.points ?? 0) > 0) out.push('points')
  } else if (msg.type === 'drew') {
    if (msg.player !== prev.me) out.push('draw')
  } else if (msg.type === 'game_over') {
    if (msg.round_winner_team !== null) out.push(msg.round_winner_team === myTeam(prev) ? 'win' : 'lose')
  }
  if (!myTurn(prev) && myTurn(next) && next.screen === 'game') out.push('turn')
  return out
}
