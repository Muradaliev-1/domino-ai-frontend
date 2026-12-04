// Ü2 kurallar ekranı: uygulamadaki iki domino türünün kısa kuralları, üç dilde.
// Kaynak: docs/04 - Oyun Kuralları.md ve tezin 03 - Kurallar.md (R-01..R-28). Kural uydurulmaz;
// metin bu iki belgeyle çelişirse belge doğrudur. AZ ve RU metinleri Claude çevirisi: anadili konuşan biri gözden geçirmeli.

import type { Lang } from './i18n'

export type RuleGame = '101' | 'telefon'
export interface RuleSection { h: string; items: string[] }
export type RuleBook = Record<RuleGame, RuleSection[]>

const tr: RuleBook = {
  '101': [
    { h: 'Taşlar ve oyuncular', items: [
      '28 taş (0|0 … 6|6), herkese 7 taş.',
      '4 kişi: 2\'ye 2 takım, takım arkadaşın karşında. Masa kurarken "herkes kendine" de seçilebilir.',
      '2 ya da 3 kişide kalan taşlar bazardır (kapalı çekme yığını).',
    ] },
    { h: 'Oynayış', items: [
      'Taş, uçtaki sayıyla eşleşen uca konur; iki uca da uyan taş iki uca da konabilir.',
      'Oynanabilir taşın varken pas geçemezsin; yoksa pas zorunlu.',
      'Bazar varsa oynanabilir taşın yokken çekersin: 2 kişide 2\'şer; 3 kişide masa ayarına göre tek-tek ya da cüt-cüt. Taşın varken çekemezsin. Bazarın son taşı (cüt-cüt\'te son 2 taşı) çekilmez; çekecek taş yoksa pas.',
    ] },
    { h: 'Tur başı', items: [
      'Maçın ilk turunu 1|1 sahibi 1|1 ile açar. Bazarlı oyunda 1|1 kimsede yoksa 2|2, 3|3 … 6|6, sonra 0|0 sahibi; hiçbiri yoksa yeniden dağıtılır.',
      'Sonraki turları önceki turun son taşını koyan, istediği taşla açar.',
      'Maç başında hiç puan yazılmamışken bekleyen puanla biten turdan sonra açılış yine zorunlu çiftle yapılır.',
    ] },
    { h: 'Tur sonu ve puan', items: [
      'Elini bitiren tarafa rakiplerin elindeki noktaların toplamı yazılır (takımda partnerin eli sayılmaz).',
      'Kapanma: kimse oynayamazsa tur biter; el toplamı düşük olan kazanır ve yüksek toplam ona yazılır.',
      'Kapanmada eşitlik: bütün ellerin toplamı kenarda bekler, sonraki turu kazanan alır.',
      'Elde tek taş olarak kalan 0|0, 10 sayılır.',
      'Bazarda kalan taşlar puana girmez.',
    ] },
    { h: '13 eşiği ve maç', items: [
      'Henüz puan yazdırmamış taraf, tek turda en az 13 almalı; daha azsa puan bekler. Aynı taraf yine kazanırsa bekleyene eklenir, tur puanı 13 ya da fazlaysa hepsi birlikte yazılır. Turu kaybedenin bekleyeni silinir.',
      'Eşik, ilk puan yazıldıktan sonra o taraf için bir daha uygulanmaz.',
      '101 puana ilk ulaşan taraf maçı kazanır.',
    ] },
  ],
  telefon: [
    { h: 'Taşlar ve oyuncular', items: [
      '2, 3 ya da 4 kişi (4\'te takımlı ya da herkes kendine); herkese 7 taş, kalanlar bazar.',
      'Bazar çekişi masa ayarı: tek-tek (son 1 taş çekilmez) ya da cüt-cüt (2\'şer, son 2 taş çekilmez).',
    ] },
    { h: 'Telefon (4 yön)', items: [
      'İki yanı ilk kapanan çift telefon olur ve 4 yöne açılır; bundan sonra yalnız onun 4 tarafına oynanır.',
      'Sonraki çiftler telefon olmaz.',
    ] },
    { h: 'Puan', items: [
      'Her oynayıştan sonra açık uçlar toplanır; toplam 5\'in katıysa oynayan tarafa yazılır, değilse puan yok.',
      'Uçtaki çift iki kez sayılır (6|6 = 12). Telefonun henüz oynanmamış tarafı 0 sayılır.',
      'Açılış taşı yalnız 5|5 (10) ve 5|0 (5) ise puan yazar.',
      'Bir oynayışta en çok 35 yazılır.',
    ] },
    { h: 'Çiftleri birlikte atma', items: [
      '2, 3 ya da 4 çifti aynı hamlede atabilirsin; her çift ayrı bir açık uca gider.',
      'Yalnız hepsi konduktan sonraki toplam 5\'in katıysa atılır; puan bir kez, bu son toplamdan yazılır.',
      'Örnek: uçlar 4 ve 1, elde 4|4 ve 1|1: ikisi birlikte, 8 + 2 = 10.',
    ] },
    { h: 'Tur sonu', items: [
      'Elini bitirene rakiplerin el toplamı 5\'in katına yukarı yuvarlanarak yazılır (12 → 15).',
      'Kapanmada düşük toplamlı kazanır, yüksek toplam 5\'e yuvarlanarak yazılır; eşitlikte toplam kenarda bekler, sonraki turu kazanan alır.',
      'Elde tek kalan 0|0, 10 sayılır. 13 eşiği yok.',
      'İlk tur 1|1 (yoksa 2|2 … 6|6, 0|0) ile açılır; sonraki turları son taşı koyan açar.',
    ] },
    { h: 'Maç', items: [
      'İlk 365\'e ulaşan kazanır; buna tur sonunda bakılır.',
      'İki taraf birden 365\'i geçerse bir tur daha oynanır, sonunda puanı çok olan kazanır (yine eşitse bir tur daha).',
      'Dominant: kaybeden masa eşiğinin (ör. 225) altındaysa genel skora 2, değilse 1 yazılır.',
      '35 nokaut (masa ayarı): bir oynayışta 35 yazan maçı doğrudan kazanır.',
    ] },
  ],
}

const az: RuleBook = {
  '101': [
    { h: 'Daşlar və oyunçular', items: [
      '28 daş (0|0 … 6|6), hər kəsə 7 daş.',
      '4 nəfər: 2-yə 2 komanda, komanda yoldaşın qarşında oturur. Masa qurarkən "hər kəs özünə" də seçilə bilər.',
      '2 və ya 3 nəfərdə qalan daşlar bazardır (bağlı çəkmə yığını).',
    ] },
    { h: 'Oyun', items: [
      'Daş ucdakı rəqəmə uyğun gələn uca qoyulur; iki uca da uyan daş hər iki uca qoyula bilər.',
      'Oynana bilən daşın varsa pas keçə bilməzsən; yoxdursa pas məcburidir.',
      'Bazar varsa, oynana bilən daşın olmayanda çəkirsən: 2 nəfərdə 2-2; 3 nəfərdə masa ayarına görə tək-tək və ya cüt-cüt. Daşın varsa çəkə bilməzsən. Bazarın son daşı (cüt-cütdə son 2 daşı) çəkilmir; çəkiləcək daş yoxdursa pas.',
    ] },
    { h: 'Turun başlanğıcı', items: [
      'Matçın ilk turunu 1|1 sahibi 1|1 ilə açır. Bazarlı oyunda 1|1 heç kimdə yoxdursa 2|2, 3|3 … 6|6, sonra 0|0 sahibi; heç biri yoxdursa yenidən paylanır.',
      'Növbəti turları əvvəlki turun son daşını qoyan istədiyi daşla açır.',
      'Matçın əvvəlində heç xal yazılmamış gözləyən xalla bitən turdan sonra açılış yenə məcburi cütlə olur.',
    ] },
    { h: 'Turun sonu və xal', items: [
      'Əlini bitirən tərəfə rəqiblərin əlindəki xalların cəmi yazılır (komandada yoldaşın əli sayılmır).',
      'Bağlanma: heç kim oynaya bilmirsə tur bitir; əl cəmi az olan qazanır və böyük cəm ona yazılır.',
      'Bağlanmada bərabərlik: bütün əllərin cəmi kənarda gözləyir, növbəti turu qazanan alır.',
      'Əldə tək daş kimi qalan 0|0 10 sayılır.',
      'Bazarda qalan daşlar xala daxil deyil.',
    ] },
    { h: '13 həddi və matç', items: [
      'Hələ xal yazdırmamış tərəf bir turda ən azı 13 almalıdır; azdırsa xal gözləyir. Eyni tərəf yenə qazanarsa gözləyənə əlavə olunur, tur xalı 13 və ya çoxdursa hamısı birlikdə yazılır. Turu uduzanın gözləyəni silinir.',
      'İlk xal yazıldıqdan sonra həmin tərəf üçün hədd bir daha tətbiq olunmur.',
      '101 xala ilk çatan tərəf matçı qazanır.',
    ] },
  ],
  telefon: [
    { h: 'Daşlar və oyunçular', items: [
      '2, 3 və ya 4 nəfər (4-də komandalı və ya hər kəs özünə); hər kəsə 7 daş, qalanlar bazardır.',
      'Bazardan çəkmə masa ayarıdır: tək-tək (son 1 daş çəkilmir) və ya cüt-cüt (2-2, son 2 daş çəkilmir).',
    ] },
    { h: 'Telefon (4 tərəf)', items: [
      'İki tərəfi ilk bağlanan cüt telefon olur və 4 tərəfə açılır; bundan sonra yalnız onun 4 tərəfinə oynanılır.',
      'Sonrakı cütlər telefon olmur.',
    ] },
    { h: 'Xal', items: [
      'Hər oyundan sonra açıq uclar toplanır; cəm 5-ə bölünürsə oynayan tərəfə yazılır, bölünmürsə xal yoxdur.',
      'Ucdakı cüt iki dəfə sayılır (6|6 = 12). Telefonun hələ oynanılmamış tərəfi 0 sayılır.',
      'Açılış daşı yalnız 5|5 (10) və 5|0 (5) olduqda xal yazır.',
      'Bir oyunda ən çox 35 yazılır.',
    ] },
    { h: 'Cütləri birlikdə atmaq', items: [
      '2, 3 və ya 4 cütü eyni gedişdə ata bilərsən; hər cüt ayrı açıq uca gedir.',
      'Yalnız hamısı qoyulandan sonrakı cəm 5-ə bölünürsə atılır; xal bir dəfə, bu son cəmdən yazılır.',
      'Nümunə: uclar 4 və 1, əldə 4|4 və 1|1: ikisi birlikdə, 8 + 2 = 10.',
    ] },
    { h: 'Turun sonu', items: [
      'Əlini bitirənə rəqiblərin əl cəmi 5-in qatına yuxarı yuvarlaqlaşdırılaraq yazılır (12 → 15).',
      'Bağlanmada cəmi az olan qazanır, böyük cəm 5-ə yuvarlaqlaşdırılıb yazılır; bərabərlikdə cəm kənarda gözləyir, növbəti turu qazanan alır.',
      'Əldə tək qalan 0|0 10 sayılır. 13 həddi yoxdur.',
      'İlk tur 1|1 (yoxdursa 2|2 … 6|6, 0|0) ilə açılır; növbəti turları son daşı qoyan açır.',
    ] },
    { h: 'Matç', items: [
      '365-ə ilk çatan qazanır; buna turun sonunda baxılır.',
      'İki tərəf birdən 365-i keçərsə bir tur da oynanılır, sonunda xalı çox olan qazanır (yenə bərabərdirsə daha bir tur).',
      'Dominant: uduzan masa həddindən (məs. 225) aşağıdırsa ümumi hesaba 2, deyilsə 1 yazılır.',
      '35 nokaut (masa ayarı): bir oyunda 35 yazan matçı birbaşa qazanır.',
    ] },
  ],
}

const ru: RuleBook = {
  '101': [
    { h: 'Кости и игроки', items: [
      '28 костей (0|0 … 6|6), каждому по 7.',
      '4 игрока: две команды 2 на 2, партнёр сидит напротив. При создании стола можно выбрать «каждый за себя».',
      'При 2 или 3 игроках оставшиеся кости — базар (закрытая колода).',
    ] },
    { h: 'Ход', items: [
      'Кость ставится к концу с тем же числом; подходящую к обоим концам можно поставить к любому.',
      'Если есть подходящая кость, пасовать нельзя; если нет — пас обязателен.',
      'Если есть базар, без подходящей кости берёшь из него: при 2 игроках по 2; при 3 — по настройке стола, по одной или по две. Пока есть ход, брать нельзя. Последняя кость базара (при «по две» — последние 2) не берётся; если брать нечего — пас.',
    ] },
    { h: 'Начало раунда', items: [
      'Первый раунд матча открывает владелец 1|1 костью 1|1. С базаром, если 1|1 ни у кого нет, — владелец 2|2, 3|3 … 6|6, затем 0|0; если нет ни одного — пересдача.',
      'Следующие раунды открывает тот, кто положил последнюю кость прошлого раунда, любой костью.',
      'Если в начале матча, пока очков ещё нет, раунд закончился с отложенными очками, следующий снова открывается обязательным дублем.',
    ] },
    { h: 'Конец раунда и очки', items: [
      'Закончившей стороне записывается сумма очков на руках соперников (рука партнёра не считается).',
      'Рыба: если никто не может ходить, раунд кончается; выигрывает меньшая сумма на руках, ей записывается большая.',
      'Ничья при рыбе: сумма всех рук откладывается, её забирает победитель следующего раунда.',
      '0|0, оставшаяся единственной костью на руке, считается за 10.',
      'Кости в базаре в очки не идут.',
    ] },
    { h: 'Порог 13 и матч', items: [
      'Сторона, ещё не записавшая очков, должна набрать за раунд не меньше 13; иначе очки откладываются. Если та же сторона снова выигрывает, они прибавляются, и при раунде на 13 и больше записываются вместе. У проигравшего раунд отложенное сгорает.',
      'После первой записи порог для этой стороны больше не действует.',
      'Матч выигрывает сторона, первой набравшая 101.',
    ] },
  ],
  telefon: [
    { h: 'Кости и игроки', items: [
      '2, 3 или 4 игрока (при 4 — командами или каждый за себя); каждому по 7 костей, остальные — базар.',
      'Добор из базара — настройка стола: по одной (последняя 1 не берётся) или по две (последние 2 не берутся).',
    ] },
    { h: 'Телефон (4 стороны)', items: [
      'Дубль, у которого первым закрылись обе стороны, становится телефоном и открывается на 4 стороны; дальше играют только на его 4 стороны.',
      'Следующие дубли телефоном не становятся.',
    ] },
    { h: 'Очки', items: [
      'После каждого хода открытые концы складываются; если сумма кратна 5, она записывается сходившей стороне, иначе очков нет.',
      'Дубль на конце считается дважды (6|6 = 12). Ещё не занятая сторона телефона считается за 0.',
      'Первая кость даёт очки, только если это 5|5 (10) или 5|0 (5).',
      'За один ход можно записать не больше 35.',
    ] },
    { h: 'Дубли вместе', items: [
      'Можно сыграть 2, 3 или 4 дубля одним ходом; каждый идёт на свой открытый конец.',
      'Только если сумма после всех кратна 5; очки записываются один раз, по этой итоговой сумме.',
      'Пример: концы 4 и 1, на руке 4|4 и 1|1: оба вместе, 8 + 2 = 10.',
    ] },
    { h: 'Конец раунда', items: [
      'Закончившему записывается сумма рук соперников, округлённая вверх до кратного 5 (12 → 15).',
      'При рыбе выигрывает меньшая сумма, записывается большая, округлённая до 5; при ничьей сумма откладывается, её забирает победитель следующего раунда.',
      '0|0, оставшаяся одна на руке, считается за 10. Порога 13 нет.',
      'Первый раунд открывается 1|1 (иначе 2|2 … 6|6, 0|0); следующие — тот, кто положил последнюю кость.',
    ] },
    { h: 'Матч', items: [
      'Выигрывает первый, набравший 365; это проверяется в конце раунда.',
      'Если 365 перешли обе стороны, играется ещё раунд, побеждает набравший больше (при равенстве — ещё раунд).',
      'Доминант: если проигравший ниже порога стола (напр. 225), в общий счёт идёт 2, иначе 1.',
      'Нокаут 35 (настройка стола): записавший 35 за один ход сразу выигрывает матч.',
    ] },
  ],
}

export const RULES: Record<Lang, RuleBook> = { tr, az, ru }
