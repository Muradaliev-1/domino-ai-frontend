// Ü1 dil altyapısı: bütün arayüz metinleri burada, üç dilde (Azərbaycanca, Türkçe, Русский).
// Dil: önce kullanıcının seçimi (localStorage), yoksa tarayıcı dili, yoksa Azərbaycanca.
// Değiştirince sayfa yeniden yüklenir (oturum jetonu sekmede kalır, masaya geri dönülür).
// AZ ve RU metinleri Claude çevirisi: anadili konuşan biri gözden geçirmeli.

export type Lang = 'az' | 'tr' | 'ru'
export const LANGS: { key: Lang; label: string }[] = [
  { key: 'az', label: 'AZ' },
  { key: 'tr', label: 'TR' },
  { key: 'ru', label: 'RU' },
]

type Entry = Record<Lang, string>

const D = {
  'app.subtitle': { tr: 'Azerbaycan dominosu · 101 puan', az: 'Azərbaycan dominosu · 101 xal', ru: 'Азербайджанское домино · 101 очко' },
  'app.description': { tr: 'Azerbaycan oyunları: domino, yapay zekâya ve arkadaşlara karşı.', az: 'Azərbaycan oyunları: domino, süni intellektə və dostlara qarşı.', ru: 'Азербайджанские игры: домино против ИИ и друзей.' },

  // ana menü (Ü1)
  'home.title': { tr: 'Oyunlar', az: 'Oyunlar', ru: 'Игры' },
  'home.domino': { tr: 'Domino', az: 'Domino', ru: 'Домино' },
  'home.dominoNote': { tr: '101 · 2 ya da 4 kişi', az: '101 · 2 və ya 4 nəfər', ru: '101 · 2 или 4 игрока' },
  'home.nard': { tr: 'Tavla', az: 'Nərd', ru: 'Нарды' },
  'home.chess': { tr: 'Satranç', az: 'Şahmat', ru: 'Шахматы' },
  'home.loto': { tr: 'Loto', az: 'Loto', ru: 'Лото' },
  'home.soon': { tr: 'yakında', az: 'tezliklə', ru: 'скоро' },
  'home.lang': { tr: 'Dil', az: 'Dil', ru: 'Язык' },
  // Ü3 profil ve arkadaşlar
  'acct.btn': { tr: 'Profil ve arkadaşlar', az: 'Profil və dostlar', ru: 'Профиль и друзья' },
  'acct.title': { tr: 'Profil ve arkadaşlar', az: 'Profil və dostlar', ru: 'Профиль и друзья' },
  'acct.loading': { tr: 'Yükleniyor…', az: 'Yüklənir…', ru: 'Загрузка…' },
  'acct.intro': { tr: 'Arkadaş eklemek için bir profil oluştur. Profil bu cihazda saklanır.', az: 'Dost əlavə etmək üçün profil yarat. Profil bu cihazda saxlanılır.', ru: 'Создай профиль, чтобы добавлять друзей. Профиль хранится на этом устройстве.' },
  'acct.create': { tr: 'Profil oluştur', az: 'Profil yarat', ru: 'Создать профиль' },
  'acct.myCode': { tr: 'Arkadaş kodun', az: 'Dost kodun', ru: 'Твой код друга' },
  'acct.copy': { tr: 'Kopyala', az: 'Kopyala', ru: 'Копировать' },
  'acct.copied': { tr: 'Kopyalandı', az: 'Kopyalandı', ru: 'Скопировано' },
  'acct.codeHelp': { tr: 'Bu kodu arkadaşına ver; kodu girince ikiniz de arkadaş olursunuz.', az: 'Bu kodu dostuna ver; kodu yazanda ikiniz də dost olursunuz.', ru: 'Дай этот код другу: когда он его введёт, вы оба станете друзьями.' },
  'acct.add': { tr: 'Arkadaş ekle', az: 'Dost əlavə et', ru: 'Добавить друга' },
  'acct.codePh': { tr: 'Arkadaş kodu', az: 'Dost kodu', ru: 'Код друга' },
  'acct.addBtn': { tr: 'Ekle', az: 'Əlavə et', ru: 'Добавить' },
  'acct.friends': { tr: 'Arkadaşlar ({n})', az: 'Dostlar ({n})', ru: 'Друзья ({n})' },
  'acct.none': { tr: 'Henüz arkadaş yok.', az: 'Hələ dost yoxdur.', ru: 'Пока нет друзей.' },
  'acct.remove': { tr: '{name} arkadaşlardan çıkar', az: '{name} dostlardan çıxar', ru: 'Удалить {name} из друзей' },
  'acct.removeAsk': { tr: '{name} arkadaş listenden çıkarılsın mı?', az: '{name} dost siyahından çıxarılsın?', ru: 'Удалить {name} из списка друзей?' },
  'acct.err.name': { tr: 'Ad 1-20 karakter olmalı.', az: 'Ad 1-20 simvol olmalıdır.', ru: 'Имя: от 1 до 20 символов.' },
  'acct.err.notFound': { tr: 'Bu kodla kimse yok.', az: 'Bu kodla heç kim yoxdur.', ru: 'Нет игрока с таким кодом.' },
  'acct.err.self': { tr: 'Bu senin kendi kodun.', az: 'Bu sənin öz kodundur.', ru: 'Это твой собственный код.' },
  'acct.err.full': { tr: 'Arkadaş listesi dolu.', az: 'Dost siyahısı doludur.', ru: 'Список друзей заполнен.' },
  'acct.err.offline': { tr: 'Sunucuya bağlanılamadı. Biraz sonra tekrar dene.', az: 'Serverə qoşulmaq olmadı. Bir az sonra yenidən yoxla.', ru: 'Не удалось подключиться к серверу. Попробуй позже.' },
  'acct.err.generic': { tr: 'Bir şeyler ters gitti. Tekrar dene.', az: 'Nəsə alınmadı. Yenidən yoxla.', ru: 'Что-то пошло не так. Попробуй ещё раз.' },
  // Ü3 çevrimiçi durum ve masaya çağırma (A-19)
  'acct.online': { tr: 'çevrimiçi', az: 'onlayn', ru: 'в сети' },
  'acct.err.friendOffline': { tr: 'Arkadaşın şu an çevrimiçi değil.', az: 'Dostun indi onlayn deyil.', ru: 'Друг сейчас не в сети.' },
  'acct.err.noTable': { tr: 'Masa artık çağrıya açık değil.', az: 'Masa artıq dəvətə açıq deyil.', ru: 'Стол уже закрыт для приглашений.' },
  'acct.err.tooSoon': { tr: 'Az önce çağırdın, biraz bekle.', az: 'İndicə çağırdın, bir az gözlə.', ru: 'Ты только что позвал, подожди немного.' },
  'acct.err.tooMany': { tr: 'Çok fazla yanlış kod. Biraz sonra tekrar dene.', az: 'Çox səhv kod. Bir az sonra yenidən yoxla.', ru: 'Слишком много неверных кодов. Попробуй позже.' },
  'room.friends': { tr: 'Arkadaşını çağır', az: 'Dostunu çağır', ru: 'Позвать друга' },
  'room.call': { tr: 'Çağır', az: 'Çağır', ru: 'Позвать' },
  'room.called': { tr: 'Çağrıldı', az: 'Çağırıldı', ru: 'Позван' },
  'room.noOnline': { tr: 'Şu an çevrimiçi arkadaşın yok.', az: 'İndi onlayn dostun yoxdur.', ru: 'Сейчас нет друзей в сети.' },
  'invite.text': { tr: '{name} seni masasına çağırıyor', az: '{name} səni masasına çağırır', ru: '{name} зовёт тебя за свой стол' },
  'invite.join': { tr: 'Katıl', az: 'Qoşul', ru: 'Войти' },
  'invite.no': { tr: 'Hayır', az: 'Xeyr', ru: 'Нет' },
  'settings.title': { tr: 'Ayarlar', az: 'Ayarlar', ru: 'Настройки' },
  'settings.sound': { tr: 'Ses', az: 'Səs', ru: 'Звук' },
  'settings.vibration': { tr: 'Titreşim', az: 'Vibrasiya', ru: 'Вибрация' },
  'stats.title': { tr: 'İstatistik · bu cihaz', az: 'Statistika · bu cihaz', ru: 'Статистика · это устройство' },
  'stats.none': { tr: 'Henüz biten maç yok', az: 'Hələ bitmiş oyun yoxdur', ru: 'Пока нет сыгранных матчей' },
  'stats.line': { tr: '{p} maç · {w} galibiyet · %{r}', az: '{p} oyun · {w} qələbə · {r}%', ru: 'матчей {p} · побед {w} · {r}%' },
  'rules.btn': { tr: 'Kurallar', az: 'Qaydalar', ru: 'Правила' },
  'rules.title': { tr: 'Oyun kuralları', az: 'Oyun qaydaları', ru: 'Правила игры' },
  'rules.close': { tr: 'Kapat', az: 'Bağla', ru: 'Закрыть' },
  'menu.back': { tr: '← Oyunlar', az: '← Oyunlar', ru: '← Игры' },

  // domino menüsü
  'lobby.name': { tr: 'Adın', az: 'Adın', ru: 'Ваше имя' },
  'lobby.defaultName': { tr: 'Oyuncu', az: 'Oyunçu', ru: 'Игрок' },
  'lobby.play4': { tr: 'Oyna (4 kişi)', az: 'Oyna (4 nəfər)', ru: 'Играть (4 игрока)' },
  'lobby.duo': { tr: 'Bota karşı (2 kişi)', az: 'Bota qarşı (2 nəfər)', ru: 'Против бота (2 игрока)' },
  'lobby.friends': { tr: 'Arkadaşlarla', az: 'Dostlarla', ru: 'С друзьями' },
  'lobby.create': { tr: 'Masa kur', az: 'Masa qur', ru: 'Создать стол' },
  'lobby.code': { tr: 'Masa kodu', az: 'Masa kodu', ru: 'Код стола' },
  'lobby.join': { tr: 'Katıl', az: 'Qoşul', ru: 'Войти' },
  'lobby.codeLen': { tr: 'Masa kodu 5 karakter', az: 'Masa kodu 5 simvoldur', ru: 'Код стола — 5 символов' },
  'lobby.invite': { tr: "Davet: masa {code} · adını yaz, Katıl'a bas", az: 'Dəvət: masa {code} · adını yaz, «Qoşul» düyməsinə bas', ru: 'Приглашение: стол {code} · введите имя и нажмите «Войти»' },
  'lobby.help': {
    tr: "4 kişi: 2 insan + 2 yapay zekâ; iki sekmede aynı adla girersen iki eli birden oynarsın (kayıtta işaretlenir). 2 kişi: sen ve yapay zekâ, bazardan 2'şer çekilir. Masa kurunca kodu arkadaşlarına gönder; boş koltuklara yapay zekâ oturur.",
    az: '4 nəfər: 2 insan + 2 süni intellekt; iki vərəqdə eyni adla girsən, iki əli birdən oynayırsan (qeyddə işarələnir). 2 nəfər: sən və süni intellekt, bazardan 2-şər daş çəkilir. Masa qurduqda kodu dostlarına göndər; boş yerlərə süni intellekt oturur.',
    ru: '4 игрока: 2 человека + 2 ИИ; если войти под одним именем в двух вкладках, вы играете обеими руками (отмечается в записи). 2 игрока: вы и ИИ, из базара берут по 2 кости. Создав стол, отправьте код друзьям; на свободные места садится ИИ.',
  },

  // yapay zekâ seviyeleri (A-12)
  'level.label': { tr: 'Yapay zekâ', az: 'Süni intellekt', ru: 'ИИ' },
  'level.show': { tr: 'Yapay zekâ: {x}', az: 'Süni intellekt: {x}', ru: 'ИИ: {x}' },
  'level.kolay': { tr: 'Kolay', az: 'Asan', ru: 'Лёгкий' },
  'level.orta': { tr: 'Orta', az: 'Orta', ru: 'Средний' },
  'level.zor': { tr: 'Zor', az: 'Çətin', ru: 'Сложный' },
  'level.usta': { tr: 'Usta', az: 'Usta', ru: 'Мастер' },
  'level.note.kolay': { tr: 'Kolay: oynayabildiği en büyük taşı atar.', az: 'Asan: oynaya bildiyi ən böyük daşı qoyur.', ru: 'Лёгкий: ходит самой крупной из доступных костей.' },
  'level.note.orta': { tr: 'Orta: kendi kendine oynayarak eğitilmiş yapay zekâ, çok hızlı.', az: 'Orta: özü-özü ilə oynayaraq öyrədilmiş süni intellekt, çox sürətli.', ru: 'Средний: ИИ, обученный игрой сам с собой, очень быстрый.' },
  'level.note.zor': { tr: 'Zor: her hamlede olası elleri tahmin edip ileriyi hesaplar.', az: 'Çətin: hər gedişdə mümkün əlləri təxmin edib irəlini hesablayır.', ru: 'Сложный: на каждом ходу угадывает возможные руки и просчитывает вперёд.' },
  'level.note.usta': { tr: 'Usta: eğitilmiş yapay zekâ + ileriyi hesaplama, en güçlüsü.', az: 'Usta: öyrədilmiş süni intellekt + irəlini hesablama, ən güclüsü.', ru: 'Мастер: обученный ИИ + расчёт вперёд, самый сильный.' },

  // bekleme
  'wait.title': { tr: 'Partner bekleniyor', az: 'Tərəfdaş gözlənilir', ru: 'Ждём партнёра' },
  'wait.text': { tr: 'Aynı yapay zekâ seviyesini seçen ikinci oyuncu girince oyun başlar. Bu sayfayı başka bir sekmede de açabilirsin.', az: 'Eyni süni intellekt səviyyəsini seçən ikinci oyunçu girəndə oyun başlayır. Bu səhifəni başqa vərəqdə də aça bilərsən.', ru: 'Игра начнётся, когда войдёт второй игрок с тем же уровнем ИИ. Эту страницу можно открыть и в другой вкладке.' },
  'wait.cancel': { tr: 'Vazgeç', az: 'İmtina et', ru: 'Отмена' },

  // masa kur
  'setup.game': { tr: 'Oyun', az: 'Oyun', ru: 'Игра' },
  'setup.telefon': { tr: 'Telefon', az: 'Telefon', ru: 'Телефон' },
  'setup.knockout': { tr: '35 nokaut', az: '35 nokaut', ru: 'Нокаут 35' },
  'setup.on': { tr: 'Açık', az: 'Açıq', ru: 'Вкл.' },
  'setup.off': { tr: 'Kapalı', az: 'Bağlı', ru: 'Выкл.' },
  'setup.dominant': { tr: 'Dominant eşiği', az: 'Dominant həddi', ru: 'Порог доминирования' },
  'setup.lvTel': { tr: "Telefon'da yapay zekâ seviyesi şimdilik tek.", az: 'Telefonda süni intellekt səviyyəsi hələlik birdir.', ru: 'В «Телефоне» пока один уровень ИИ.' },
  'setup.noteTel': { tr: "365 puan. Her oynayışta uçların toplamı 5'in katıysa yazılır; ilk çiftin iki yanı kapanınca 4 yöne açılır. Kaybeden eşiğin altında kalırsa genel skora 2 yazılır.", az: '365 xal. Hər gedişdə ucların cəmi 5-ə bölünürsə yazılır; ilk cütün iki tərəfi bağlananda 4 tərəfə açılır. Uduzan həddən aşağı qalarsa ümumi hesaba 2 yazılır.', ru: '365 очков. После каждого хода сумма концов, кратная 5, записывается; первый дубль после закрытия двух сторон открывается на 4 стороны. Если проигравший ниже порога, в общий счёт идёт 2.' },
  'setup.players': { tr: 'Oyuncu', az: 'Oyunçu', ru: 'Игроки' },
  'setup.p4': { tr: "4 kişi · 2'ye 2", az: '4 nəfər · 2-yə 2', ru: '4 игрока · 2 на 2' },
  'setup.p3': { tr: '3 kişi', az: '3 nəfər', ru: '3 игрока' },
  'setup.p2': { tr: '2 kişi', az: '2 nəfər', ru: '2 игрока' },
  'setup.team': { tr: 'Takım', az: 'Komanda', ru: 'Команды' },
  'setup.teamOn': { tr: 'Takımlı', az: 'Komandalı', ru: 'Командная' },
  'setup.solo': { tr: 'Takımsız', az: 'Komandasız', ru: 'Каждый за себя' },
  'setup.draw': { tr: 'Bazardan çekiş', az: 'Bazardan götürmə', ru: 'Добор с базара' },
  'setup.draw1': { tr: 'Tek-tek', az: 'Tək-tək', ru: 'По одной' },
  'setup.draw2': { tr: 'Cüt-cüt', az: 'Cüt-cüt', ru: 'По две' },
  'setup.lvSolo': { tr: 'Takımsız masada yapay zekâ seviyesi şimdilik tek.', az: 'Komandasız masada süni intellekt səviyyəsi hələlik birdir.', ru: 'За столом без команд пока один уровень ИИ.' },
  'setup.note3': { tr: '101 puan, 3 kişi, herkes kendine, bazarlı (7 taş). 101\'e ilk ulaşan kazanır.', az: '101 xal, 3 nəfər, hərə özü üçün, bazarlı (7 daş). 101-ə ilk çatan qalib gəlir.', ru: '101 очко, 3 игрока, каждый за себя, с базаром (7 костей). Побеждает первый, кто наберёт 101.' },
  'setup.noteSolo': { tr: '101 puan, 4 kişi, herkes kendine. Bitirene bütün rakiplerin eli yazılır; 101\'e ilk ulaşan kazanır.', az: '101 xal, 4 nəfər, hərə özü üçün. Bitirənə bütün rəqiblərin əli yazılır; 101-ə ilk çatan qalib gəlir.', ru: '101 очко, 4 игрока, каждый за себя. Вышедшему записываются очки всех соперников; побеждает первый, кто наберёт 101.' },
  'setup.lv2': { tr: '2 kişide yapay zekâ seviyesi şimdilik tek.', az: '2 nəfərlikdə süni intellekt səviyyəsi hələlik birdir.', ru: 'Для 2 игроков пока один уровень ИИ.' },
  'setup.note4': { tr: "101 puan, 2'ye 2 takım. Masayı kurunca kodu paylaş; arkadaşlar istediği koltuğa oturur, boş koltuklara yapay zekâ.", az: '101 xal, 2-yə 2 komanda. Masanı qurduqda kodu paylaş; dostlar istədiyi yerə oturur, boş yerlərə süni intellekt.', ru: '101 очко, 2 на 2. Создав стол, поделитесь кодом; друзья садятся куда хотят, на свободные места — ИИ.' },
  'setup.note2': { tr: '101 puan, bazarlı 2 kişilik. Arkadaşın gelmezse yapay zekâya karşı oynarsın.', az: '101 xal, bazarlı 2 nəfərlik. Dostun gəlməsə, süni intellektə qarşı oynayırsan.', ru: '101 очко, на двоих с базаром. Если друг не придёт, играете против ИИ.' },
  'setup.go': { tr: 'Masayı kur', az: 'Masanı qur', ru: 'Создать' },
  'setup.back': { tr: 'Geri', az: 'Geri', ru: 'Назад' },

  // masa (özel)
  'room.share': { tr: 'Davet bağlantısını paylaş', az: 'Dəvət linkini paylaş', ru: 'Поделиться приглашением' },
  'room.shareText': { tr: 'Domino masama gel: {code}', az: 'Domino masama gəl: {code}', ru: 'Садись за мой стол в домино: {code}' },
  'room.copied': { tr: 'Bağlantı kopyalandı', az: 'Link kopyalandı', ru: 'Ссылка скопирована' },
  'room.start': { tr: 'Başlat', az: 'Başlat', ru: 'Начать' },
  'room.leave': { tr: 'Masadan çık', az: 'Masadan çıx', ru: 'Выйти из-за стола' },
  'room.wait1': { tr: "Arkadaşların gelince Başlat'a bas; boş koltuğa yapay zekâ oturur.", az: 'Dostların gələndə «Başlat» düyməsinə bas; boş yerə süni intellekt oturur.', ru: 'Когда друзья придут, нажмите «Начать»; на свободное место сядет ИИ.' },
  'room.waitN': { tr: "Arkadaşların gelince Başlat'a bas; boş koltuklara yapay zekâ oturur.", az: 'Dostların gələndə «Başlat» düyməsinə bas; boş yerlərə süni intellekt oturur.', ru: 'Когда друзья придут, нажмите «Начать»; на свободные места сядет ИИ.' },
  'room.full': { tr: 'Masa dolu, başlatabilirsin.', az: 'Masa doludur, başlada bilərsən.', ru: 'Стол заполнен, можно начинать.' },
  'room.hostWait': { tr: 'Masayı kuranın başlatması bekleniyor…', az: 'Masanı quranın başlatması gözlənilir…', ru: 'Ждём, пока создатель стола начнёт игру…' },
  'seat.empty': { tr: 'Boş', az: 'Boş', ru: 'Свободно' },
  'seat.team': { tr: 'Takım {x}', az: 'Komanda {x}', ru: 'Команда {x}' },
  'seat.you': { tr: 'sen', az: 'sən', ru: 'вы' },
  'seat.host': { tr: 'kurucu', az: 'qurucu', ru: 'создатель' },
  'seat.away': { tr: 'bağlantı bekleniyor', az: 'bağlantı gözlənilir', ru: 'ждём подключения' },
  'seat.tap': { tr: 'dokun, otur', az: 'toxun, otur', ru: 'нажмите, чтобы сесть' },
  'seat.open': { tr: 'Arkadaşa aç', az: 'Dosta aç', ru: 'Открыть для друга' },
  'seat.bot': { tr: 'Bota ver', az: 'Bota ver', ru: 'Отдать боту' },

  // oyuncular
  'who.ai': { tr: 'Yapay zekâ', az: 'Süni intellekt', ru: 'ИИ' },
  'who.partner': { tr: 'Partner', az: 'Tərəfdaş', ru: 'Партнёр' },
  'who.rival': { tr: 'Rakip', az: 'Rəqib', ru: 'Соперник' },

  // masa üstü
  'hud.us': { tr: 'Biz', az: 'Biz', ru: 'Мы' },
  'hud.you': { tr: 'Sen', az: 'Sən', ru: 'Вы' },
  'hud.bot': { tr: 'Bot', az: 'Bot', ru: 'Бот' },
  'hud.meta': { tr: "{t}'e · Tur {n}", az: '{t} xala · Raund {n}', ru: 'до {t} · Раунд {n}' },
  'hud.bazar': { tr: 'Bazar {n}', az: 'Bazar {n}', ru: 'Базар {n}' },
  'pass.bubble': { tr: 'Pas', az: 'Pas', ru: 'Пас' },
  'together.btn': { tr: '{x} birlikte at · +{n}', az: '{x} birlikdə at · +{n}', ru: '{x} вместе · +{n}' },
  'pass.btn': { tr: 'Pas geç', az: 'Pas keç', ru: 'Пас' },
  'bazar.title': { tr: 'Oynanacak taşın yok · bazardan çek', az: 'Oynamağa daşın yoxdur · bazardan çək', ru: 'Нечем ходить · возьмите из базара' },
  'bazar.aria': { tr: 'Bazardan taş çek', az: 'Bazardan daş çək', ru: 'Взять кость из базара' },
  'net.waking': { tr: 'Sunucuya bağlanılıyor… Sunucu uykudaysa açılması bir dakikayı bulabilir.', az: 'Serverə qoşulur… Server yuxudadırsa, açılması bir dəqiqəyə qədər çəkə bilər.', ru: 'Подключение к серверу… Если сервер спал, запуск может занять до минуты.' },
  'net.connecting': { tr: 'Bağlantı kuruluyor…', az: 'Bağlantı qurulur…', ru: 'Подключение…' },
  'net.closed': { tr: 'Bağlantı kapandı (başka sekmede açık olabilir)', az: 'Bağlantı kəsildi (başqa vərəqdə açıq ola bilər)', ru: 'Соединение закрыто (возможно, игра открыта в другой вкладке)' },
  'seat.tiles': { tr: '{n} taş', az: '{n} daş', ru: 'костей: {n}' },
  'hint.noTile': { tr: 'Oynanacak taşın yok', az: 'Oynamağa daşın yoxdur', ru: 'Нечем ходить' },
  'hint.open': { tr: 'Sıra sende · açılış taşını sürükle ya da dokun', az: 'Növbə səndədir · açılış daşını sürüşdür və ya toxun', ru: 'Ваш ход · перетащите или нажмите первую кость' },
  'hint.turn': { tr: 'Sıra sende · sürükle ya da dokun', az: 'Növbə səndədir · sürüşdür və ya toxun', ru: 'Ваш ход · перетащите или нажмите' },
  'hint.aiThinking': { tr: 'Yapay zekâ düşünüyor…', az: 'Süni intellekt düşünür…', ru: 'ИИ думает…' },
  'hint.plays': { tr: '{x} oynuyor…', az: '{x} oynayır…', ru: '{x} ходит…' },
  'hint.passed': { tr: 'Pas geçtin · {x}', az: 'Pas keçdin · {x}', ru: 'Вы пасуете · {x}' },

  // tur sonu
  'over.oppAI': { tr: 'yapay zekâ', az: 'süni intellekt', ru: 'ИИ' },
  'over.oppRivals': { tr: 'rakipler', az: 'rəqiblər', ru: 'соперники' },
  'over.matchWon': { tr: 'Maçı kazandınız!', az: 'Matçı qazandınız!', ru: 'Вы выиграли матч!' },
  'over.matchLost': { tr: 'Maçı {x} kazandı', az: 'Matçı {x} qazandı', ru: 'Матч выиграл: {x}' },
  'over.draw': { tr: 'Kapandı · berabere', az: 'Bağlandı · heç-heçə', ru: 'Рыба · ничья' },
  'over.roundWon': { tr: 'Turu kazandınız', az: 'Raundu qazandınız', ru: 'Раунд ваш' },
  'over.roundLost': { tr: 'Turu {x} aldı', az: 'Raundu {x} aldı', ru: 'Раунд взял: {x}' },
  'over.out': { tr: 'Bitirdi', az: 'Bitirdi', ru: 'Вышел' },
  'over.knock': { tr: '35 · nokaut', az: '35 · nokaut', ru: '35 · нокаут' },
  'over.series': { tr: 'Genel skor {s}', az: 'Ümumi hesab {s}', ru: 'Общий счёт {s}' },
  'over.extra': { tr: ' · ek tur', az: ' · əlavə raund', ru: ' · доп. раунд' },
  'over.l1tel': { tr: 'Tur {n} · tur sonu {p}, oynayışlarla {q}', az: 'Raund {n} · raund sonu {p}, gedişlərlə {q}', ru: 'Раунд {n} · в конце {p}, за ходы {q}' },
  'over.closed': { tr: 'Kapandı', az: 'Bağlandı', ru: 'Рыба' },
  'over.newMatch': { tr: 'Yeni maç', az: 'Yeni matç', ru: 'Новый матч' },
  'over.next': { tr: 'Sonraki tur', az: 'Növbəti raund', ru: 'Следующий раунд' },
  'over.waiting': { tr: 'Bekleniyor…', az: 'Gözlənilir…', ru: 'Ждём…' },
  'over.l1': { tr: 'Tur {n} · {p} puan', az: 'Raund {n} · {p} xal', ru: 'Раунд {n} · очков: {p}' },
  'over.l1tie': { tr: 'Tur {n} · eşitlik, {p} puan havuza', az: 'Raund {n} · bərabərlik, {p} xal hovuza', ru: 'Раунд {n} · ничья, {p} очков в банк' },
  'over.wait13': { tr: ' · 13 altı, bekliyor: {p}', az: ' · 13-dən az, gözləyir: {p}', ru: ' · меньше 13, ждёт: {p}' },
  'over.target': { tr: 'Hedef {t}', az: 'Hədəf {t}', ru: 'Цель: {t}' },
  'over.look': { tr: 'Masaya bak', az: 'Masaya bax', ru: 'Посмотреть стол' },
  'over.show': { tr: 'Sonucu göster', az: 'Nəticəni göstər', ru: 'Показать итог' },

  // bildirimler
  'toast.full': { tr: 'Oda doldu, oyun başlıyor', az: 'Otaq doldu, oyun başlayır', ru: 'Стол заполнен, игра начинается' },
  'toast.round': { tr: 'Tur {n}: {x} açar', az: 'Raund {n}: {x} açır', ru: 'Раунд {n}: начинает {x}' },
  'toast.drewMe': { tr: 'Bazardan {n} taş çektin', az: 'Bazardan {n} daş çəkdin', ru: 'Вы взяли из базара: {n}' },
  'toast.drew': { tr: '{x} bazardan {n} taş çekti', az: '{x} bazardan {n} daş çəkdi', ru: '{x} взял из базара: {n}' },
  'toast.left': { tr: '{x} bağlantısı koptu, bekleniyor...', az: '{x}: bağlantı kəsildi, gözlənilir...', ru: '{x}: связь потеряна, ждём...' },
  'toast.botTook': { tr: '{x} yerine yapay zekâ oynuyor.', az: '{x} əvəzinə süni intellekt oynayır.', ru: 'Вместо {x} играет ИИ.' },
  'toast.back': { tr: '{x} geri döndü.', az: '{x} geri qayıtdı.', ru: '{x} снова в игре.' },
  'toast.points': { tr: '{x} +{n} yazdı', az: '{x} +{n} yazdı', ru: '{x}: +{n}' },

  // sunucu hataları (sunucu `reason` kodu gönderir; bilinmeyen kodda sunucunun metni)
  'err.no_room': { tr: 'Bu kodla masa bulunamadı.', az: 'Bu kodla masa tapılmadı.', ru: 'Стол с таким кодом не найден.' },
  'err.started': { tr: 'Bu masada oyun başladı.', az: 'Bu masada oyun artıq başlayıb.', ru: 'За этим столом игра уже идёт.' },
  'err.full': { tr: 'Masa dolu.', az: 'Masa doludur.', ru: 'Стол заполнен.' },
  'err.seat_locked': { tr: 'Oyun başladı, koltuk değişmez.', az: 'Oyun başlayıb, yer dəyişmir.', ru: 'Игра началась, места не меняются.' },
  'err.seat_taken': { tr: 'Bu koltuk boş değil.', az: 'Bu yer boş deyil.', ru: 'Это место занято.' },
  'err.not_host_seats': { tr: 'Koltukları yalnız masayı kuran ayarlar.', az: 'Yerləri yalnız masanı quran tənzimləyir.', ru: 'Места распределяет только создатель стола.' },
  'err.seat_occupied': { tr: 'Dolu koltuk bota verilemez.', az: 'Dolu yer bota verilə bilməz.', ru: 'Занятое место нельзя отдать боту.' },
  'err.not_host_start': { tr: 'Oyunu masayı kuran başlatır.', az: 'Oyunu masanı quran başladır.', ru: 'Игру начинает создатель стола.' },
  'err.no_draw': { tr: 'Şimdi bazardan çekemezsin.', az: 'İndi bazardan çəkə bilməzsən.', ru: 'Сейчас нельзя брать из базара.' },
  'err.not_turn': { tr: 'Şimdi senin sıran değil!', az: 'İndi sənin növbən deyil!', ru: 'Сейчас не ваш ход!' },
  'err.illegal': { tr: 'Yasadışı hamle!', az: 'Qaydaya zidd gediş!', ru: 'Недопустимый ход!' },
  'err.invalid': { tr: 'Geçersiz hamle', az: 'Yanlış gediş', ru: 'Неверный ход' },
} satisfies Record<string, Entry>

export type Key = keyof typeof D

function detect(): Lang {
  try {
    const v = window.localStorage.getItem('domino.lang')
    if (v === 'az' || v === 'tr' || v === 'ru') return v
  } catch { /* depolama yok */ }
  try {
    for (const l of navigator.languages ?? [navigator.language]) {
      const k = l.slice(0, 2).toLowerCase()
      if (k === 'az' || k === 'tr' || k === 'ru') return k
    }
  } catch { /* tarayıcı yok (birim testi) */ }
  return 'az'
}

let current: Lang = detect()

export function lang(): Lang {
  return current
}

/** Birim testleri ve dil seçimi: dili değiştir (seçim hatırlanır). */
export function setLang(l: Lang, remember = false) {
  current = l
  if (remember) {
    try { window.localStorage.setItem('domino.lang', l) } catch { /* depolama yok */ }
  }
}

/** Çeviri: `{ad}` yer tutucuları vars'tan doldurulur. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const s = D[key][current]
  return s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`))
}

/** Sunucu hata kodu çevirisi; bilinmeyen kodda sunucunun metni. */
export function errText(reason: string | undefined, fallback: string): string {
  const k = `err.${reason}`
  return reason && k in D ? t(k as Key) : fallback
}

/** Testler: her anahtar üç dilde dolu mu. */
export const DICT: Record<string, Entry> = D
