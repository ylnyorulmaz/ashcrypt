# AGENTS.md

ASHCRYPT üzerinde çalışan kodlama ajanları ve geliştiriciler için kılavuz. Oyunun ne olduğu ve nasıl oynandığı [README.md](README.md)'de, görsel ve yazı kuralları [SANAT.md](SANAT.md)'de.

Bu dosyayla kod çelişirse kod doğrudur. Çelişkiyi görürsen dosyayı da düzelt.

## Kısaca

- `index.html` yalnız arayüzü tutar. Oyun kodu `js/`, stil `css/` klasöründe. Hepsi elle yazılmış düz dosyalar, olduğu gibi yayınlanır.
- Derleme adımı, `package.json`, paket, otomatik test ve CI yok. Bunları ekleme, gerekiyorsa önce sor.
- Dışarıdan yalnız üç şey yüklenir: Three.js 0.187.0 ve Dexie 4.4.7 (jsDelivr, sürümler sabit), Grenze yazı tipi (Google Fonts). Dexie açılıştan sonra yüklenir, gelmezse oyun onsuz çalışır.
- Dil Türkçe: oyundaki bütün yazılar, kod yorumları, belgeler, commit ve PR metinleri. Değişken ve fonksiyon adları çoğunlukla İngilizce.
- `main` yayındaki sürümdür: <https://ylnyorulmaz.com/ashcrypt/>. `main`'e giren hata oyuncuya gider.

## Komutlar

Çalıştır:

```bash
python3 -m http.server 8000 --bind 127.0.0.1   # http://127.0.0.1:8000
```

`index.html`'i çift tıklamak da yeter. İki durumda da internet gerekir.

Söz dizimini denetle (her değişiklikten sonra):

```bash
for f in js/*.js; do node --check "$f" || echo "BOZUK: $f"; done && echo tamam
```

Yayına giden her değişiklikte sürüm sayısını artır. Yoksa tarayıcı bir süre eski dosyayla yeniyi karıştırabilir ve oyun açılmayabilir:

```bash
python3 -c "
import re
s = open('index.html', encoding='utf8').read()
v = max(map(int, re.findall(r'\?v=(\d+)', s))) + 1
open('index.html', 'w', encoding='utf8').write(re.sub(r'\?v=\d+', '?v=%d' % v, s)); print(v)"
```

160'tan fazla satır 300 karakterden uzun, en uzunu 1.000 karakteri geçer. Ararken çıktıyı kırp: `grep -rn beginAttack js | cut -c1-200`.

## Dosyalar

**Genel alan ortaktır.** `js/` dosyaları modül değildir: en üstteki her `var` ve `function` bütün dosyalardan görünür. Modül yapma, çünkü `index.html` çift tıklanınca tarayıcı modül dosyalarını yüklemez. Yeni bir üst düzey ad vermeden önce `grep -rn` ile başka dosyada kullanılmadığına bak, ikinci tanım birincisini sessizce ezer.

**Sıra önemlidir.** Dosyalar `index.html`'deki sırayla çalışır. Bir fonksiyonun içinden sonraki dosyadaki adı çağırabilirsin, ama dosyanın en üst düzeyinde çalışan satır yalnız öncekileri görür. Yeni dosya için `index.html`'e aynı biçimde bir satır ekle.

**`css/`:** `yerlesim.css` yerleşim ve ölçüler, `zifir.css` renk ve yüzeylerdir ve ilkini ezer. Renk değiştirirken `zifir.css`'e bak: `:root` ikisinde de tanımlı, geçerli olan oradaki.

**`<head>`:** `importmap` ve küçük bir modül. Modül Three.js'i `window.THREE` yapar, oyun kodu onu genel ad olarak kullanır.

**`<body>`:** simgeler (`<symbol id="i-…">`), `#game-canvas`, HUD ve tam ekranlar (`#start-screen`, `#mutator-screen`, `#pause-screen`, `#save-screen`, `#end-screen`, `#feedback-screen`).

**`js/`:** çalışma sırasıyla:

| Dosya | İçinde | Önemli adlar |
|---|---|---|
| `hata.js` | Günlük, karedeki hatayı yalıtma, açılış hatası yazısı | `LOG`, `guard`, `showFatalError` |
| `depo.js` | `localStorage` sarmalayıcısı | `depo` |
| `denge.js` | Denge ve oyun verisi | `BALANCE`, `TILE`, `TILE_SIZE` |
| `ses.js` | Ses sentezi, efektler, müzik | `AudioSys` (`play`, `start`, `tick`, `toggleMute`), `DEF` |
| `sahne.js` | Çizici, kamera, görüntü kalitesi | `renderer`, `CAM_OFFSET`, `GFX`, `applyGfx`, `watchFrameTime` |
| `durum.js` | Oyun durumu ve oyuncu | `state`, `player`, `resetPlayer`, `getPlayerStats` |
| `sanat.js` | Palet, geometri, gölgelendirici, ışık, tek geçişli eğri | `PAL`, `artRnd`, `Sculpt`, `U`, `inkMaterial`, `overlayBlend`, `castPolar`, `POST` |
| `mahzen.js` | Kat görseli, sütun, küp, sunak, merdiven | `buildFloorArt`, `GEO`, `geo`, `SHRINE_COL` |
| `karakter.js` | Karakterler ve hareket | `HERO_DEFS`, `ENEMY_DEFS`, `ENEMY_LOOK`, `makeRig`, `weaponGeo`, `animRig` |
| `efekt.js` | Efektler, gözler, mermiler, ganimet görüntüsü | `FX`, `buildProjectile`, `buildLootMesh`, `ART.frame` |
| `kopru.js` | Oyunla görselin bağlandığı yer, kapak | `hitReact`, `slashFx`, `buildTitleScene`, `heroFall`, `endFrame` |
| `harita.js` | Harita üretimi, çarpışma, yol bulma | `generateDungeon`, `hasLineOfSight`, `isBlocked`, `walkClear`, `findPath`, `moveWithSlide`, `clearWorld` |
| `kat.js` | Katı planla, kur ve doldur | `floorPlan`, `buildFloor` |
| `dusman.js` | Düşmanlar, saldırılar, gardiyan, ganimet | `spawnEnemy`, `spawnKeeper`, `beginAttack`, `stepAttack`, `chase`, `spawnMaybeElite`, `stepRisers`, `skeletonAI`, `archerAI`, `zombieAI`, `crawlerAI`, `lidAI`, `mournerAI`, `bossAI`, `spawnLoot` |
| `dovus.js` | Dövüş ve hasar | `damagePlayer`, `damageEnemy`, `rawDamage`, `killEnemy`, `processDeaths`, `lightCurse`, `stepCurse`, `performBasicAttack`, `performSpecial`, `performDash`, `paintGear` |
| `alet.js` | Elde taşınanlar (şamdan, fıçı), küreğin Göm'ü, ustalık | `gearKind`, `takeTool`, `dropHeld`, `throwBarrel`, `shovelBury`, `train`, `skillLevel`, `skillText` |
| `tuzak.js` | Tuzaklar: ölü sarmaşık, kara çamur, köz yatağı, yer mumu | `placeTraps`, `placeEmbers`, `putTrap`, `trapAt`, `trapTile`, `openGround`, `stepTraps`, `stepHearths`, `mireOf`, `cutVines` |
| `arayuz.js` | Etkileşim kartı ve HUD | `interactPrimary`, `updateInteractCard`, `updateHUD`, `showBanner`, `updateGoal` |
| `arayuz.js` | Mini harita | `updateMinimap` |
| `girdi.js` | Girdi | `keys`, `joy`, `control`, `readMoveDir`, `paintControls`, `issueDesktopClick` |
| `akis.js` | Oyun akışı ve ekranlar | `showScreen`, `setPause`, `startRun`, `openMutatorScreen`, `endGame`, `press`, `goMenu`, `openFeedback`, `feedbackInfo` |
| `plan.js` | Büyük harita | `openMap`, `closeMap`, `mapOpen`, `drawPlan` |
| `dongu.js` | Kare döngüsü | `updatePlaying`, `audioFrame`, `animate` |
| `kayit.js` | Kayıt, devam etme, kayıt ekranı ve menü | `snapshot`, `placeSave`, `saveTick`, `writeSave`, `openSaves`, `resumeRun`, `heroList`, `currentHero`, `findHero`, `paintMenu`, `setMenu`, `paintSaves` |

## Nasıl işler

**Evreler.** `state.phase` altı değerden biridir: `menu`, `playing`, `paused`, `mutator`, `gameover`, `broken` (koşu bir hatayla durdu). Oyun yalnız `playing` iken ilerler.

**Kare.** `animate` her karede evreye göre `updatePlaying`, `titleFrame` ya da `endFrame` çağırır, sonra sesi günceller ve `POST.render()` ile sahneyi bir kez çizip filmik eğriyi uygular. `dt` en çok 0,05 saniyedir: saniyede 20 karenin altında oyun atlamaz, ağır çekime girer.

`updatePlaying` sırası: süreler, yürüme, hedef seçme ve vurma, atılma, kasırga, düşmanlar, `separateEnemies`, mermiler, alev izi, lanet patlamaları (`stepCurse`), ganimet, etkileşim kartı, kamera, `ART.frame`, mini harita. Vuruş duraksaması (`state.hitStop`) sırasında fonksiyon baştan döner.

**Koordinatlar.** Zemin x-z düzlemidir. Bir karo 2 birimdir ve karo `(gx, gz)`'nin merkezi dünyada `(gx * 2, gz * 2)`'dir. Dünyadan karoya: `Math.floor(x / TILE_SIZE + 0.5)`. Kamera `(+16, +19, +16)` yönünden bakar: ekranda sağ `(+1, -1)`, ekranda aşağı `(+1, +1)`. Koşuda `camYaw` bu ofseti oyuncunun çevresinde çevirir, `camZoom` yakınlaştırır. Bakış bırakılınca `camYaw` 0'a döner. Yürüme yönü `camScreenAxes` ile aynı açıya uyar. Mini harita ve büyük harita varsayılan yönde kalır.

**Süre.** 3 dakika ve 7 dakika aynı 4 katı oynar. `state.sessionLimit` saniyedir, `sessionTime` yalnız `playing` iken artar. Süre dolunca `openBell` sorar, `timeAsked` bir kez olur. Tempo puanı `BALANCE.bell` içindedir ve yalnız süre dolmadan eklenir. Eski Hızlı kayıt `maxFloors === 2` ise eski 2 kat ve küçük harita kalır.

**Harita.** Eski 2 katlık kayıtta 36x36 karo ve en çok 7 oda, diğerlerinde 44x44 ve en çok 10 oda. İlk oda başlangıçtır, odalar kurulunca başlangıca yürüme uzaklığına göre dizilir (`buildFloor`): `rooms[1]` en yakını, sonuncusu merdiveni tutanın odasıdır.

**Derinlik.** Bir katta kimin, kaç tane ve ne güçte çıkacağı `BALANCE.depth` tablosunda, satır başına bir kattır. Aynı katta yakın oda daha seyrek, uzak oda daha kalabalık ve biraz daha canlıdır. Temizlenen oda yeniden dolmaz. `floorPlan` satırı seçer, Sonsuz'da liste bitince formülle sürdürür. Sonuç `state.plan`'dadır, `spawnEnemy` can ve hasarı oradan alır. `state.boss` merdiveni tutandır: gardiyan (`isBoss`) ya da iri bir düşman (`keeper`, `spawnKeeper`). Yalnız gardiyana özgü işler `isBoss`'a, merdiveni tutana özgü işler `e === state.boss`'a bakar. Seçkinler (`elite`) `spawnMaybeElite` ile, planın `elite` olasılığıyla çıkar.

**Pusu ve topraktan çıkış.** `buildFloor` bir odayı boş bırakıp `state.ambush`'a yazar. `stepRisers` oyuncu odaya girince yere halka koyar (`riseLater`), süre dolunca düşmanı çıkarır (`riseNow`), hepsi ölünce eşya bırakır. Ağıtçı da ölü kaldırırken `riseNow` kullanır, o düşman `summoned` olur ve puan, altın, eşya vermez.

**Karşılaşma.** Oda sayısı `BALANCE.depth` içindeki `count` ile, koridor sayısı `halls` ile artar. Yakın oda tenha, uzak oda kalabalık ve daha çeşitli olur. İlk oda boş kalır.

**Tuzak odalar.** Tuzak yerde bir dairedir: `state.traps` içinde `{ kind, x, z, r, hp, hits }`. Köz yatağı `ember` türüdür, `placeEmbers` koyar. Yer mumu `state.hearths` içindedir, kat görseli kurulurken yazılır, kayda ayrıca girmez. Sayılar `BALANCE.traps`'te, kattaki oda sayısı `BALANCE.depth`'te (`traps`). `placeTraps` yalnız odaların hepsine basmadan ulaşılıyorsa (`openGround`) koyar, bu denetimi atlama. Eşya, düşman, mum ve fıçı tuzağın üstüne konmaz (`trapAt`). `findPath`'in beşinci değeri: verilmezse tuzağı görmez (düşmanlar böyle yürür), `null` hepsinden dolaşır, bir tuzak verilirse yalnız ona basar. Zararı `damagePlayer(…, true)` ile verilir: bu, vuruş sonrası dokunulmazlığı ne bekler ne başlatır. Düşmanlar yalnız seni kovalarken ve görünürken can kaybeder, yoksa sen gelmeden ölürlerdi.

**Büyük harita.** `openMap` evreyi `paused` yapar ama duraklat ekranı yerine `map-screen`'i açar. `drawPlan` açılışta bir kez çizer ve yalnız `state.explored`'daki yeri gösterir. Yeni bir kat nesnesi haritada görünecekse oraya `at(o)` denetimiyle ekle. Bekçi de böyledir: karosu görülmeden çizilmez. Küçük harita, merdiven yokken bekçinin yönünü kenarda gösterir.

**Görünürlük oynanışın parçasıdır.** `updatePlaying`, düşmanın `mesh.visible` değerini `hasLineOfSight` ve fener menzili (`torchRadius`) ile her karede yazar. Hedef seçme, otomatik vurma, tıklama ve mini harita bu değere bakar. Görsel bir iş için elle değiştirme.

**Ekrandaki ışık ile oyun menzili ayrıdır.** Oyun tarafı `torchRadius` (temelde 14,5) kullanır, ekranda ışığın değdiği yer bunun yaklaşık 0,61 katıdır (`REACH`). Aradaki karanlıkta düşmanı gözleri ve sesi ele verir.

**Saldırılar.** Kefenli, okçu ve gardiyan aynı yapıyı kullanır:

```js
var a = { wind: 0.45, rest: 0.35, gap: 0.40, dx: dx, dz: dz, strike: function (e, a) { /* vuruş anı */ } };
ringMark(e, a, 0.95, 1.25); // yerdeki halka: bedenden uzaklık, yarıçap
beginAttack(e, a);          // gerisini her karede stepAttack yürütür
```

`wind` uyarı süresi, `rest` vuruştan sonraki açık an, `gap` sonraki saldırıya kadar bekleme. İsteğe bağlı `during` uyarı sırasında, `after` vuruştan sonra her karede çalışır (Sürünen `after` içinde atılır). Seçkinin ikinci saldırısını `twice(e)` ayarlar. Süreler oyun saatinde akar, duraklatınca durur. Sersemleyen düşmanın saldırısı `cancelAttack` ile düşer. Şişkin bunun yerine fitil kullanır (`lightFuse`).

**Kapak.** `damageEnemy`, hasarı `guardOf(e, kx, kz)` ile çarpar. Kapak Taşıyan saldırmıyorken önden gelen vuruşun `guard` kadarı geçer. Yönsüz hasar (kasırga, patlama, yanık) kapağı aşar. Yeni bir saldırı eklerken vuruşun yönünü ver ki kapak çalışsın.

**Eldeki şey.** `gearKind()` o an neyle vurulduğunu söyler: `sword`, `axe`, `shovel`, `staff`, `candle`, `barrel`. Kürek, baltanın yuvasına giren bir silahtır (`item.kind`). Şamdan ve fıçı `player.held`'dedir ve silahın önüne geçer. Güçlerini `heldStats` o anki silahtan hesaplar. Silaha göre ayrım yazarken `activeSlot` yerine `gearKind()` kullan.

**Ustalık.** Vuran her yer `train(tür, puan)` çağırır. Puan `state.hero.skill`'de durur, `getPlayerStats` kademeyi hasara çevirir. Biten koşunun boş kaydı (`empty: true`) karakteri de taşır.

**Ölüm.** `killEnemy` düşmanı kuyruğa koyar, `processDeaths` döngüler bitince `finishDeath` ile işler. Şişkin ilk ölümde patlamaz: önce şişer, süre dolunca ölür ve patlar.

**"Patlayan Ölüler".** Ölüm hemen işlenir (altın, eşya, merdiven), patlama arkadan gelir: `finishDeath` `lightCurse` çağırır, halka ve ses başlar, `stepCurse` süre dolunca `triggerExplosion` yapar. Sayılar `BALANCE.curseBlast` içinde. Halka oyuncuya değen alandır (`radius` 1,5), düşman ve küplere daha geniş değer (`blastRadius` 3,2). Bekleyen patlamalar `state.curseBlasts` içindedir, kat değişince silinir.

**Geri bildirim.** Sunucu yok. `openFeedback` son koşunun bilgisini (`feedbackInfo`, sonuç `state.outcome`) oyuncuya gösterir, `mailto:` bağlantısı ya da panoya kopyalama ile çıkar. Ekran açıkken oyun tuşları çalışmaz (`fbOpen`). Yazı alanı 500 harfle sınırlı: Türkçe harfler bağlantıda uzar ve Windows'ta 2.000 karakteri geçen `mailto:` bağlantısı açılmayabilir. Yeni bir kişisel bilgi ya da kendiliğinden gönderim ekleme.

**Girdi.** `control` son kullanılanı tutar. `touch` ve `keys` menzildeki düşmana kendiliğinden vurur, `mouse` yalnız tıklanana. `body.touch` sınıfı yazıları ve düzeni cihaza göre değiştirir.

**Ses.** Sesler `DEF` içinde tanımlıdır: `ad: [çeşit sayısı, tepe seviyesi, yankı payı, en kısa aralık, kurucu]`. `AudioSys.play('ad', { x, z })` konum verilince uzaklık ve yönle çalar. Tarayıcı kuralı gereği ses ilk dokunuşta açılır.

**Ayarlar.** `localStorage`: `ashcrypt_best` (rekor), `ashcrypt_gfx` (görüntü), `ashcrypt_isik` (parlaklık), `ashcrypt_ogrendi` (ilk ipuçları gösterildi), `ashcrypt_turler` (hangi düşmanın ipucu gösterildi), `ashcrypt_karakter` (menüde seçili karakter). Adlarını değiştirirsen oyuncunun rekoru ve ayarı kaybolur. Kodda `localStorage` yerine hep `depo` kullan (`depo.js`): depo kapalı ya da doluyken hata atmaz.

**Günlük.** `LOG.debug`, `info`, `warn`, `error` (`alan, mesaj, ek`). Bellekte 200, `localStorage`'da (`ashcrypt_gunluk`) 40 satır kalır, hiçbir yere gönderilmez. Uyarı ve hatalar konsola da düşer, adrese `?log` eklenince hepsi. `LOG.text()` hepsini verir. Geri bildirim ekranı son hataları oyuncuya gösterip metne ekler (`LOG.tail`). Yinelenen satır yeni satır açmaz, sayısı artar.

**Hata olunca.** Bir parçanın hatası öbürlerini durdurmaz:

- Karedeki parçalar `guard('ad', fonksiyon, dt)` ile çalışır. Düşman ve mermi tek tek yalıtılır: art arda altı kare bozulan düşman `dropEnemy` ile çıkarılır.
- `checkExit`, merdiveni tutan hatayla kaybolduysa merdiveni açar.
- `makeFloor`, kurulamayan katı iki kez daha dener.
- Oyuncunun ya da çizimin kendisi 30 kare üst üste bozulursa `broke` koşuyu durdurur ve "Fener söndü" ekranını açar. Bu sırada kayıt yazılmaz, `writeSave` da bozuk koşuyu reddeder, böylece son sağlam kayda dönülür.
- Ekran kartı bağlantısı koparsa oyun duraklar, geri gelince sürer (`sahne.js`).

**Silah yerleri.** Üç yer sabittir. Gürz kılıcın yerini, Teber ve Kürek baltanın yerini paylaşır; `kind` alanı ayırır. Lanet sayıları `curseMods(state.floor)` ile okunur. Niş ganimeti `state.caches` içindedir, kayda `floor.caches` olarak girer.

**Karakterler.** Sınıflar `BALANCE.heroes`'da, karakter `state.hero`'dadır: `{ id, born, sec, cls, name, skill }`. `cls` ya da `name` eski kayıtta yoktur, bu yüzden hep `heroClass(h)` ve `heroName(h)` ile oku. Görünüş `heroLookId` ile seçilir (`knight`, `tailor`, `coffin`); üçü de `lamp`, `weapon`, `off`, `armL`, `armR` ve `cape` kemiklerini taşır, `animRig` onları `hero` diye yürütür. Sınıf değişince `ensureHeroMesh` ağı yeniler. Başlangıç ekranının hangi yüzü göstereceğini `menuView` söyler (`setMenu`), CSS onu `data-view`'dan okur. İsim oyuncunun yazdığı metindir: ekrana `textContent` ile yaz, günlüğe koyma.

**Koşu kaydı.** Yerler karaktere bağlıdır: `h:<id>` karakterin kendisi, `a:<id>` süren koşusu, `m:<id>:<sıra>` elle kayıtları (sınırsız). Bir kayıt düz veridir: `{ slot, v, savedAt, hero, run, player, floor }`.

- Karakterin son hali, satırlarının en yenisindekidir (`findHero`). Yeni satırın saatini hep `stampFor(id)` ile ver.
- Silinen karakterin `h:` satırı `gone: true` olur ve geri gelmez.
- Tek karakterli sürümün yerleri (`auto`, `k1`, `k2`, `k3`) her açılışta `takeOld` ile yeni yerlere çevrilir, eski satırlara dokunulmaz.

- `hero` karakterin koşudan ayrı bilgisidir (`state.hero`, `newHero`). Karaktere kalıcı bir şey eklenecekse yeri orasıdır.
- `run`, `player` ve düşmanlar `plain` ile alınır: `RUN_SKIP`, `PLAYER_SKIP`, `ENEMY_SKIP` dışındaki bütün düz alanlar kendiliğinden kaydolur ve geri gelir. Üç boyutlu nesneler düşer, `placeSave` onları yeniden kurar.
- `floor` haritanın kendisidir, tohum yoktur. Düşmana giden bağlar sırayla yazılır: merdiveni tutan `floor.boss`, pusudan çıkanlar `floor.ambush.list`, ağıtçının kaldırdıkları `raised`. `buildFloor(saved)` yalnız taşı kurar (süs haritadan türediği için aynı çıkar), içini `placeSave` doldurur.
- Asıl depo Dexie (`ashcrypt` veritabanı, `saves` tablosu). Evre değişimlerinde, elle kayıtta ve sayfadan çıkarken aynı kayıt `localStorage`'a da (`ashcrypt_kayit_<yer>`) yazılır, çünkü kapanan sekmede yalnız o yazma kesin biter. Açılışta yeni olan geçerlidir.
- Silinen kayıt `empty: true` ile yazılır. Satırı gerçekten silme: öbür depodaki eski kopya geri gelir.
- Otomatik kaydı tek yer başlatır: `animate` içindeki `saveTick`. Yeni bir kayıt anı gerekiyorsa oradaki `key`'e ekle.

## Uyulacak kurallar

**Oynanış**

- Her saldırı vurmadan önce hem bedende hem yerde haber verir. Yerdeki işaret, vuruşun gerçekten değdiği yerle aynı olmalı.
- Boş `catch` yazma: en azından `LOG.warn` ile neyin neden atlandığını yaz. Her karede çalışan yere `LOG.info` koyma.
- `updatePlaying`'e yeni bir bölüm eklerken `guard` ile çağır.
- Günlüğe oyuncunun yazdığı metni ya da kişisel bilgi koyma. Metin e-postaya eklenebilir.
- Saldırı zamanlamasını `setTimeout` ile yapma, `beginAttack` kullan. Eski sürümde duraklatınca darbeler kayboluyordu.
- Düşman canını doğrudan azaltma. Vuruş tepkisi olacaksa `damageEnemy`, olmayacaksa (yanık, iz, kıvılcım) `rawDamage`. Diziden kendin silme.
- `damagePlayer(miktar, kim)` çağrısında ikinci değeri hep ver. Bitiş ekranı "Seni öldüren" satırında onu yazar.
- Dokunma butonlarını `press(el, fn)` ile bağla, `click` ile değil: başka parmak ekrandayken tarayıcı `click` üretmez, yani yürürken buton çalışmaz.
- Tam ekranları `showScreen(id)` ile aç. İlk 400 ms'lik dokunuşu yutar, yoksa çubuğu bırakan parmak yanlışlıkla kart seçer.
- Oyuncuya tuş söyleyen her yazının dokunmatik karşılığı da olmalı (`paintControls`, `updateGoal`, `spawnStairs`).
- Denge sayılarını `BALANCE` içinde değiştir, ama önce sayının gerçekten okunduğuna bak (aşağıda "Tuzaklar").

**Görsel**

- Önce [SANAT.md](SANAT.md)'yi oku. Özellikle: tek ışık fener, süs yok, doygun kırmızı yalnız tehlike için, önce ses sonra göz sonra beden.
- Görsel kodda `Math.random` kullanma. `artRnd` ya da yerel bir `mulberry(tohum)` kullan, ses kodu da kendi üretecini (`mr`, `rnd`) kullanır. Böylece görsel değişiklik haritayı ve ganimeti değiştirmez.
- Paylaşılan modeli `geo('ad', kurucu)` ile bir kez üret. Kata özel geometriye `userData.own = true`, kata özel malzemeye `userData.ownMat` ver ki `clearWorld` boşaltsın.
- Saydam malzemeyi `overlayBlend` ile hazırla.
- Dışarıdan resim, model, ses ya da kütüphane ekleme. Renk yönetimi bilerek kapalı, açma.

**Yazı**

- Kısa, sakin, ünlemsiz. Oyuncuya ne yapacağını söyleyen satır her zaman açık kalır.

## Sık işler

**Denge ayarı.** `BALANCE` içindeki sayıyı değiştir, README'deki tabloyu da güncelle. Kat zorluğu için `BALANCE.depth`.

**Yeni düşman.** Dokunulacak yerler:

1. `denge.js`, `BALANCE.enemies`: sayılar ve ad
2. `karakter.js`, `ENEMY_DEFS` ve `ENEMY_LOOK`: beden, boy, renk. Şekli olan parça sayısı en çok 13 (`RIG_MAX`, gölgelendiricideki `uB[13]`)
3. `karakter.js`, `animRig`: yürüyüş ve saldırı duruşu
4. `dusman.js`'te yeni bir davranış fonksiyonu ve `dongu.js`, `updatePlaying` içindeki düşman dalına bir satır
5. `efekt.js`, `FX` içindeki `EYES`: karanlıkta görünen ilk işaret
6. `ses.js`, `DEF`: saldırı öncesi sesi. `hitReact`, `damageEnemy` ve `finishDeath` içindeki tür ayrımları
7. `denge.js`, `BALANCE.depth` içindeki `mix` (ve ilk çıktığı katta `intro`): ortaya çıkması
8. `arayuz.js`, `KIND_TIP`: ilk karşılaşmada görünen bir cümle

**Yeni lanet.** `BALANCE.mutators`'a ekle, `<symbol id="i-…">` simgesini çiz, etkisini `state.mutator === '…'` denetimiyle yaz (`getPlayerStats`, `damagePlayer`, `rollRarity`, `finishDeath`, `updatePlaying` örnek).

**`state`, `player` ya da düşmana yeni alan.** Düz veriyse kayda kendiliğinden girer, bir şey yapma. Kaydolmaması gerekiyorsa (süren efekt, başka nesneye bağ) ilgili `SKIP` listesine ekle. Eski kayıtta bu alan yoktur, o yüzden kod yokluğunda da çalışmalı.

**Kata yeni bir nesne türü** (sandık gibi, örnek: `state.traps`). `state`'teki dizisini `RUN_SKIP`'e, içeriğini `snapshot`'taki `floor`'a, ağını kuran satırı `placeSave`'e ekle. Yeni düşman türü için ek iş yok, `placeSave` onu `spawnEnemy` ile kurar. Düşman başka bir düşmanı tutuyorsa (`raised` gibi) alanı `ENEMY_SKIP`'e ekle ve sırasını yaz.

**Kaydın biçimini değiştirme.** Eski kayıt açılamayacaksa `SAVE_V`'yi artır ve `goodSave`'e gelmeden eskisini yeni biçime çevir.

**Yeni ses.** `DEF`'e satır ekle, `AudioSys.play` ile çağır.

**Yeni efekt ağı.** `FX` içinde ağı kurmak yetmez, `attach` ve `meshes` listelerine de ekle. Yoksa hesaplanır ama hiç çizilmez.

**Yeni silah.** Dört silah yeri vardır. Dördüncü yer menzillidir: yay baştan durur, arbalet onun yerini alır (`BALANCE.crossbow`). Kullanılmayan menzilli silah sırtta asılıdır, sadak da oradadır. Var olan yere yeni tür eklemek için kürek örnektir: `BALANCE.shovel`, `weaponGeo`'da `kind`, `performBasicAttack`, `performSpecial`, `paintGear`, `SKILL`, `spawnLoot`. Beşinci yer küçük bir ekleme değildir, önce sor.

**Yeni taşınan şey.** `BALANCE`'a sayıları, `alet.js`'te `takeTool` ve `dropHeld`, `updateHeroWeaponMesh`'e görüntüsü, `updateInteractCard`'a kartı, `SKILL`'e ustalığı.

## Test

Otomatik test yok. "Çalışıyor" demek için oyunu açıp denemek gerekir.

**Her değişiklikte**

1. Söz dizimi denetimi (yukarıda).
2. Oyunu aç, tarayıcı konsolunda hata olmadığına bak. Açılışta hata olursa ekranı kaplayan bir hata yazısı çıkar (`showFatalError`), oyun sırasındaki hatalar konsola ve günlüğe düşer. Hatalar yalıtıldığı için oyun sürüyor görünebilir: `LOG.text()` içinde `HATA` arama işini atlama.
3. Değiştirdiğin şeyi oyunda gör.

**Değişikliğe göre**

| Değişen | Ayrıca dene |
|---|---|
| Kontroller, HUD, ekranlar | 1366x768, 390x844 ve 844x390 boyutları. Dokunma benzetiminde çubuk basılıyken bütün butonlar |
| Dövüş, düşman, denge | Üç mod, bir pusu, bir seçkin, dört silah, şamdan, fıçı, bir gardiyan dövüşü, dövüş ortasında duraklatma |
| Harita, kat geçişi | Birkaç kat üst üste inme, merdiven ve lanet ekranı, Ana Menü'ye dönüp yeniden başlama |
| Tuzak odalar | Üç modda birkaç tohum: 1. katta yok, `openGround()` doğru. Çamurdan yürüyerek ve Kaçın ile çıkma, sarmaşığı her silahla kesme, çevresinden ve içine tıklama, takılan düşman, yarım kesilmiş sarmaşıkla kayıt |
| Kayıt, `state`, `player`, düşman alanları | İki karakter arasında gidip gelme, eski sürümde yazılmış kayıt. Dövüşte, yarı canlı gardiyanda, merdiven açıkken ve lanet ekranında sekmeyi gerçekten kapatıp açma. Dexie engelliyken ve depo kapalıyken açılış. Ölümden sonra Devam Et'in kalkması |
| Görsel | Üç parlaklık, "Düşük" görüntü, karanlıktaki düşmanın gözü ve yerdeki işaretler |
| Ses | İlk dokunuşta açılma, `N`, sekme arka plandayken susma |

**İç değerlere ulaşma.** Üst düzey adlar tarayıcı konsolundan doğrudan görünür: `startRun('quick')`, `spawnStairs(player.x + 1, player.z)`, `state.floor = 3; buildFloor()`. Aynı haritayı tekrar kurmak için `startRun`'dan önce `Math.random`'ı tohumlu bir üreteçle değiştir.

**Ekran kartı olmayan makinede** yazılım çizimi bir kareyi yüzlerce milisaniyeye çıkarır ve oyun ağır çekime girer. Orada ölçülen hız gerçek cihazı göstermez, yalnız iki sürümü karşılaştırmaya yarar.

**Henüz denenmemiş olanlar:** gerçek iPhone ya da Android telefon, gerçek ekran kartında hız, seslerin kulağa gelişi. Bunları denemediysen denemiş gibi yazma.

## Tuzaklar

- **Çakışan ad.** İki dosyada aynı üst düzey ad hata vermez, sonraki öncekini ezer. Tarayıcının kendi adlarını da (`name`, `status`, `top`) kullanma.
- **Etkisiz ayarlar.** `BALANCE` içindeki şu değerleri hiçbir kod okumaz: `goldDrop`, `lootChance`, `goldPerFloor`, `friendlyFireRatio`. Şişkin'in `damage` değeri de patlamayı etkilemez. Gerçek değerler `finishDeath` içinde yazılı: eşya şansı %24 (Hazine Laneti'nde %38), altın 6-12 (gardiyan 80), Şişkin patlaması 24 hasar, düşmanlara yarısı. Gardiyanın temel hasarı (24) `spawnBoss` içinde.
- **İşaretlerin ağı ortaktır.** Süresi dolan yer işaretinin ağı havuza döner ve başka işarete verilir. Hareket ettirirken `moveMark` kullan, doğrudan `fx.m.position` yazma.
- **Diziyi sondan dolaş.** Mermi, küp ve düşman dizileri dolaşılırken kısalabilir.
- **Sabit sınırlar.** Aynı anda 6 geçici ışık (`DYN`), 420 parçacık, 34 temas gölgesi, 24 çift göz. Aşınca hata çıkmaz, fazlası görünmez ya da en eskisi silinir.
- **Bir kare içinde iki sistem aynı değeri yazabilir.** Şişkin'in fitil parıltısını `animRig`, saldıran düşmanın göz kızarmasını `stepAttack` yazar (`uHeat`).
- **Kayıt ekranı alttakini gizler.** `showSaves` geldiği ekranı kapatır, `hideSaves` geri açar. Üst üste iki tam ekran açık kalırsa yazılar birbirine karışır.
- **Kullanılmayan kalıntılar.** Müzikte `NEY`, `TAN`, `OST`, `BOS` dizileri, `tek`, `tan`, `ney` sesleri ve `spawnBurst` artık çağrılmıyor. Bazı adlar ve yorumlar da eski stilden kalma ("kontur", "yıldız"), geçerli kural SANAT.md'dedir.

## Bilinen eksikler

Bunlar bilinen durumlardır, istenmeden düzeltmeye girişme:

- Altının kullanım yeri yok.
- Lanet seçmek zorunlu, pas geçilemez.
- Yüzüğü kuşanınca eskisi kaybolur ve kart ikisini karşılaştırmaz. Silahta yalnız ortalama hasar farkı yazar.
- Asanın mermisi, hedef görünse de duvar ya da sütun köşesine takılabilir.
- Sesi kapatma tercihi hatırlanmaz.
- Hasar yazılarının süresi kare sayısına bağlıdır, 120 Hz ekranda iki kat hızlı kaybolur.

## Git ve PR

- `main`'e doğrudan push yapma. Dal aç, PR aç, `main`'e squash ile birleştir. Birleştirme kararı depo sahibinindir.
- Bir PR bir iş yapsın. İstenmeyen temizlik ve yeniden düzenlemeyi karıştırma.
- PR metni Türkçe olsun: önce ne görülüyordu, şimdi ne görülüyor, nasıl yapıldı, ne denendi, ne denenmedi.
- Hız ya da denge iddiasını ölçümle yaz, ölçmediysen söyle.
- Depo herkese açık. Anahtar, kişisel bilgi ya da kendi makinenin yollarını koyma.

## Belgeleri güncel tut

| Kodda değişen | Güncellenecek |
|---|---|
| Kontrol, mod, silah, düşman, eşya, lanet, sunak, skor | `README.md` |
| Dosya, sistem, kural, tuzak, test yolu | `AGENTS.md` |
| Stil, renk, oda, ses anlayışı, görsel performans, kaynak ya da lisans | `SANAT.md` |
| Yalnız Claude Code'a özgü çalışma biçimi | `CLAUDE.md` |

Bir bilgiyi tek yerde tut, diğerlerinden oraya bağlantı ver.
