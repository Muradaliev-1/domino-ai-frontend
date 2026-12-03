// Backend mesaj protokolü (domino-ai-backend main.py / game.py, D-26, D-32). Yalnız genişletilir, alanlar değişmez.

export type Tile = [number, number]

/** Kol: L/R ana sıranın uçları; U/D Telefon'da çatalın yukarı/aşağı kolları (F-07) */
export type Side = 'L' | 'R' | 'U' | 'D'

export interface MoveDict {
  tile: Tile
  to_left: boolean
  is_pass: boolean
  /** Telefon: hamlenin kolu (101'de yok, to_left'ten çıkar) */
  side?: Side | null
  /** Telefon: bu oynayışın yazdırdığı puan (yayında) */
  points?: number
  /** Telefon birlikte atma: en az 2 çift, her biri ayrı kola; tile/side ilk parçanınki */
  parts?: { tile: Tile; side: Side }[]
}

export const sideOfMove = (mv: MoveDict): Side => (mv.side ?? (mv.to_left ? 'L' : 'R'))

/** Maç durumu. Takımlıda iki taraf; takımsızda (F-08) oyuncu başına bir değer. */
export interface MatchPublic {
  score: number[]
  pending: number[]
  unlocked: boolean[]
  round_no: number
  target: number
}

export interface GameStateMsg {
  type: 'game_state'
  board: Tile[]
  your_hand: Tile[]
  your_index: number
  current_player: number
  is_your_turn: boolean
  legal_moves: MoveDict[]
  left_val: number
  right_val: number
  hand_sizes: number[]
  pass_count: number
  is_game_over: boolean
  team_scores: [number, number]
  players: Record<string, string>
  missing_numbers: boolean[][]
  match: MatchPublic
  /** 2 kişilik mod (R-20..R-28): yoksa 4 */
  num_players?: number
  /** bazardaki taş sayısı (2 kişilik), içeriği gizli */
  boneyard_size?: number
  /** oynanacak taşın yok, bazardan elle çekmelisin (2 kişilik); bekleyen taş sayısı gizli */
  must_draw?: boolean
  /** koltuk → insan adı (F-02; yoksa `players` slot düzeninde) */
  seat_names?: Record<string, string>
  /** takımlı mı (F-08: false = takımsız, her koltuk kendi tarafı; yoksa true) */
  teams?: boolean
  /** bazar çekişi: 1 tek-tek, 2 cüt-cüt */
  draw?: number
  /** oyun türü (F-07): yoksa 101 */
  game?: 'telefon' | '101'
  /** Telefon: çatalın yukarı/aşağı kolları, çatalın ana sıradaki yeri (-1 yok), tur içinde yazılanlar */
  arms?: { up: Tile[]; down: Tile[] }
  spinner?: number
  spinner_open?: boolean
  round_points?: number[]
  /** şu an botun oynadığı koltuklar (asıl botlar + devralınan insan koltukları, F-02) */
  bot_seats?: number[]
}

/** Özel masa (F-02) lobisinde bir koltuk */
export interface LobbySeat {
  seat: number
  name: string | null
  bot: boolean
  away: boolean
  host: boolean
}

export interface LobbyMsg {
  type: 'lobby'
  code: string
  num_players: number
  your_seat: number | null
  is_host: boolean
  seats: LobbySeat[]
  /** yapay zekâ seviyesi (A-12): 4 kişilik takımlıda kolay|orta|zor|usta, diğerlerinde null */
  level?: string | null
  /** F-08 masa ayarları */
  teams?: boolean
  draw?: number
  /** F-07 Telefon ayarları */
  game?: 'telefon' | '101'
  knockout?: boolean
  dominant?: number
}

export interface GameOverMsg {
  type: 'game_over'
  team_a_score: number
  team_b_score: number
  winner: string
  hands: Tile[][]
  reason: 'out' | 'blocked' | string
  /** turu kazanan taraf: takımlıda takım (0/1), takımsızda oyuncu; null = eşitlik */
  round_winner_team: number | null
  match: MatchPublic
  match_winner: number | null
  num_players?: number
  /** takımsızda false; taraf başına sayılan el toplamları (F-08) */
  teams?: boolean
  counted?: number[]
  /** Telefon (F-07): tur içinde yazılanlar, genel skor, bu maçın genel skora katkısı (1/2), ek tur */
  game?: 'telefon' | '101'
  round_points?: number[]
  series?: number[]
  series_points?: number
  extra_round?: boolean
  /** Ü1 dil bağımsız ayrıntı (eski sunucu göndermez) */
  round_no?: number
  points?: number
  pot_add?: number
  waiting13?: number
}

export interface MoveMsg {
  type: 'agent_move' | 'human_move'
  player: number
  name?: string
  move: MoveDict
  board: Tile[]
  /** Telefon */
  arms?: { up: Tile[]; down: Tile[] }
  spinner?: number
}

export type ServerMsg =
  | { type: 'joined'; room_id: string; slot: number; token?: string; resumed?: boolean; message: string; waiting: boolean; num_players?: number; seat?: number; private?: boolean; code?: string | null; level?: string | null; teams?: boolean; draw?: number; game?: 'telefon' | '101' }
  | LobbyMsg
  | { type: 'drew'; player: number; count: number; boneyard_size: number }
  | { type: 'room_full'; message: string }
  | { type: 'game_started'; message: string; players: Record<string, string>; seat_names?: Record<string, string>; round_no?: number; starter?: number }
  | GameStateMsg
  | GameOverMsg
  | MoveMsg
  | { type: 'agent_thinking'; player: number; message: string }
  | { type: 'player_left'; message: string; slot?: number; seat?: number; grace?: number; bot?: boolean }
  | { type: 'player_back'; message: string; slot: number; seat?: number }
  | { type: 'error'; message: string; fatal?: boolean; reason?: string }
  | { type: 'pong' }

export type ClientMsg =
  | ({ type: 'move' } & MoveDict)
  | { type: 'rematch' }
  | { type: 'ping' }
  | { type: 'seat'; seat: number }
  | { type: 'bot'; seat: number; on: boolean }
  | { type: 'start' }
  | { type: 'leave' }
  | { type: 'draw' }

/** Taş kimliği: yönden bağımsız, "küçük-büyük". */
export const tileId = (t: readonly number[]): string => (t[0] <= t[1] ? `${t[0]}-${t[1]}` : `${t[1]}-${t[0]}`)
export const isDouble = (t: readonly number[]): boolean => t[0] === t[1]
export const HUMAN_SEATS = [0, 2]
/** Sunucu bot_seats göndermezse (eski sunucu) otomatik odanın sabit düzeni */
export const defaultBots = (players: number): number[] => (players === 2 ? [1] : players === 3 ? [1, 2] : [1, 3])
export const teamOf = (p: number): 0 | 1 => (p % 2 === 0 ? 0 : 1)

/** Hamlenin masaya giden taş(lar)ı ve kolları (birlikte atmada hepsi). */
export const partsOf = (mv: MoveDict): { tile: Tile; side: Side }[] =>
  mv.parts && mv.parts.length ? mv.parts : [{ tile: mv.tile, side: sideOfMove(mv) }]
