# AGENTS.md

ASHCRYPT üzerinde çalışan kodlama ajanları ve geliştiriciler için kılavuz. Oyunun ne olduğu ve nasıl oynandığı [README.md](README.md)'de, görsel ve yazı kuralları [SANAT.md](SANAT.md)'de.

Bu dosyayla kod çelişirse kod doğrudur. Çelişkiyi görürsen dosyayı da düzelt.

## Kısaca

- Oyunun tamamı tek dosyada: `index.html` (yaklaşık 4.740 satır, 380 KB). CSS, HTML, oyun mantığı, gölgelendiriciler, modeller ve ses hep orada.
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
python3 -c "
import re
s = open('index.html', encoding='utf8').read()
print(re.findall(r'<script>(.*?)</script>', s, re.S)[-1])" > /tmp/ashcrypt.js && node --check /tmp/ashcrypt.js && echo tamam
```

Bölüm başlıklarını satır numarasıyla listele:

```bash
grep -nE '^ {7}([0-9]+|[A-E])\. ' index.html
```

`index.html` içinde 300 karakterden uzun 160'tan fazla satır var, en uzunu 1.000 karakteri geçer. Ararken çıktıyı kırp: `grep -n beginAttack index.html | cut -c1-200`.

## `index.html` haritası

Satır numaraları her değişiklikte kayar, o yüzden burada yok. Yukarıdaki komutla ya da adı arayarak bul.

**`<head>`:** `importmap` ve küçük bir modül. Modül Three.js'i `window.THREE` yapar, oyun kodu onu genel ad olarak kullanır.

**`<style>`:** iki katmandır. İlk kısım yerleşim ve ölçüler, `Zifir: süs yok.` yorumundan sonrası renk ve yüzeylerdir ve ilk kısmı ezer. Renk değiştirirken ikinci kısma bak: `:root` iki yerde tanımlı, geçerli olan ikincisi.

**`<body>`:** simgeler (`<symbol id="i-…">`), `#game-canvas`, HUD ve tam ekranlar (`#start-screen`, `#mutator-screen`, `#pause-screen`, `#save-screen`, `#end-screen`, `#feedback-screen`).

**Oyun kodu:** tek bir `window.onload` fonksiyonunun içinde. Bölümler dosyadaki sırayla:

| Bölüm | İçinde | Önemli adlar |
|---|---|---|
| 1 | Denge ve oyun verisi | `BALANCE`, `TILE`, `TILE_SIZE` |
| 2 | Ses sentezi, efektler, müzik | `AudioSys` (`play`, `start`, `tick`, `toggleMute`), `DEF` |
| 3 | Çizici, kamera, görüntü kalitesi | `renderer`, `CAM_OFFSET`, `GFX`, `applyGfx`, `watchFrameTime` |
| 4 | Oyun durumu ve oyuncu | `state`, `player`, `resetPlayer`, `getPlayerStats` |
| A | Palet, geometri, gölgelendirici, ışık, son işlem | `PAL`, `artRnd`, `Sculpt`, `U`, `inkMaterial`, `overlayBlend`, `castPolar`, `POST` |
| B | Kat görseli, sütun, küp, sunak, merdiven | `buildFloorArt`, `GEO`, `geo`, `SHRINE_COL` |
| C | Karakterler ve hareket | `HERO_DEFS`, `ENEMY_DEFS`, `ENEMY_LOOK`, `makeRig`, `weaponGeo`, `animRig` |
| D | Efektler, gözler, mermiler, ganimet görüntüsü | `FX`, `buildProjectile`, `buildLootMesh`, `ART.frame` |
| E | Oyunla görselin bağlandığı yer, kapak | `hitReact`, `slashFx`, `buildTitleScene`, `heroFall`, `endFrame` |
| 6 | Harita üretimi, çarpışma, yol bulma | `generateDungeon`, `hasLineOfSight`, `isBlocked`, `walkClear`, `findPath`, `moveWithSlide`, `clearWorld` |
| 7 | Katı planla, kur ve doldur | `floorPlan`, `buildFloor` |
| 8 | Düşmanlar, saldırılar, gardiyan, ganimet | `spawnEnemy`, `spawnKeeper`, `beginAttack`, `stepAttack`, `chase`, `skeletonAI`, `archerAI`, `zombieAI`, `bossAI`, `spawnLoot` |
| 9 | Dövüş ve hasar | `damagePlayer`, `damageEnemy`, `rawDamage`, `killEnemy`, `processDeaths`, `lightCurse`, `stepCurse`, `performBasicAttack`, `performSpecial`, `performDash` |
| 10 | Etkileşim kartı ve HUD | `interactPrimary`, `updateInteractCard`, `updateHUD`, `showBanner`, `updateGoal` |
| 11 | Mini harita | `updateMinimap` |
| 12 | Girdi | `keys`, `joy`, `control`, `readMoveDir`, `paintControls`, `issueDesktopClick` |
| 13 | Oyun akışı ve ekranlar | `showScreen`, `setPause`, `startRun`, `openMutatorScreen`, `endGame`, `press`, `goMenu`, `openFeedback`, `feedbackInfo` |
| 14 | Kare döngüsü | `updatePlaying`, `audioFrame`, `animate` |
| 15 | Kayıt, devam etme, kayıt ekranı ve menü | `snapshot`, `placeSave`, `saveTick`, `writeSave`, `openSaves`, `resumeRun`, `paintMenu`, `paintSaves` |

5 numaralı bölüm yok, yerini A-E aldı.

## Nasıl işler

**Evreler.** `state.phase` beş değerden biridir: `menu`, `playing`, `paused`, `mutator`, `gameover`. Oyun yalnız `playing` iken ilerler.

**Kare.** `animate` her karede evreye göre `updatePlaying`, `titleFrame` ya da `endFrame` çağırır, sonra sesi günceller ve `POST.render()` ile çizer. `dt` en çok 0,05 saniyedir: saniyede 20 karenin altında oyun atlamaz, ağır çekime girer.

`updatePlaying` sırası: süreler, yürüme, hedef seçme ve vurma, atılma, kasırga, düşmanlar, `separateEnemies`, mermiler, alev izi, lanet patlamaları (`stepCurse`), ganimet, etkileşim kartı, kamera, `ART.frame`, mini harita. Vuruş duraksaması (`state.hitStop`) sırasında fonksiyon baştan döner.

**Koordinatlar.** Zemin x-z düzlemidir. Bir karo 2 birimdir ve karo `(gx, gz)`'nin merkezi dünyada `(gx * 2, gz * 2)`'dir. Dünyadan karoya: `Math.floor(x / TILE_SIZE + 0.5)`. Kamera `(+16, +19, +16)` yönünden bakar: ekranda sağ `(+1, -1)`, ekranda aşağı `(+1, +1)`.

**Harita.** Hızlı modda 36x36 karo ve en çok 7 oda, diğerlerinde 44x44 ve en çok 10 oda. İlk oda başlangıçtır, odalar kurulunca başlangıca yürüme uzaklığına göre dizilir (`buildFloor`): `rooms[1]` en yakını, sonuncusu merdiveni tutanın odasıdır.

**Derinlik.** Bir katta kimin, kaç tane ve ne güçte çıkacağı `BALANCE.depth` tablosunda, satır başına bir kattır. `floorPlan` satırı seçer, Sonsuz'da liste bitince formülle sürdürür. Sonuç `state.plan`'dadır, `spawnEnemy` can ve hasarı oradan alır. `state.boss` merdiveni tutandır: gardiyan (`isBoss`) ya da iri bir düşman (`keeper`, `spawnKeeper`). Yalnız gardiyana özgü işler `isBoss`'a, merdiveni tutana özgü işler `e === state.boss`'a bakar.

**Görünürlük oynanışın parçasıdır.** `updatePlaying`, düşmanın `mesh.visible` değerini `hasLineOfSight` ve fener menzili (`torchRadius`) ile her karede yazar. Hedef seçme, otomatik vurma, tıklama ve mini harita bu değere bakar. Görsel bir iş için elle değiştirme.

**Ekrandaki ışık ile oyun menzili ayrıdır.** Oyun tarafı `torchRadius` (temelde 14,5) kullanır, ekranda ışığın değdiği yer bunun yaklaşık 0,61 katıdır (`REACH`). Aradaki karanlıkta düşmanı gözleri ve sesi ele verir.

**Saldırılar.** Kefenli, okçu ve gardiyan aynı yapıyı kullanır:

```js
var a = { wind: 0.45, rest: 0.35, gap: 0.40, dx: dx, dz: dz, strike: function (e, a) { /* vuruş anı */ } };
ringMark(e, a, 0.95, 1.25); // yerdeki halka: bedenden uzaklık, yarıçap
beginAttack(e, a);          // gerisini her karede stepAttack yürütür
```

`wind` uyarı süresi, `rest` vuruştan sonraki açık an, `gap` sonraki saldırıya kadar bekleme. İsteğe bağlı `during`, uyarı sırasında her karede çalışır. Süreler oyun saatinde akar, duraklatınca durur. Sersemleyen düşmanın saldırısı `cancelAttack` ile düşer. Şişkin bunun yerine fitil kullanır (`lightFuse`).

**Ölüm.** `killEnemy` düşmanı kuyruğa koyar, `processDeaths` döngüler bitince `finishDeath` ile işler. Şişkin ilk ölümde patlamaz: önce şişer, süre dolunca ölür ve patlar.

**"Patlayan Ölüler".** Ölüm hemen işlenir (altın, eşya, merdiven), patlama arkadan gelir: `finishDeath` `lightCurse` çağırır, halka ve ses başlar, `stepCurse` süre dolunca `triggerExplosion` yapar. Sayılar `BALANCE.curseBlast` içinde. Halka oyuncuya değen alandır (`radius` 1,5), düşman ve küplere daha geniş değer (`blastRadius` 3,2). Bekleyen patlamalar `state.curseBlasts` içindedir, kat değişince silinir.

**Geri bildirim.** Sunucu yok. `openFeedback` son koşunun bilgisini (`feedbackInfo`, sonuç `state.outcome`) oyuncuya gösterir, `mailto:` bağlantısı ya da panoya kopyalama ile çıkar. Ekran açıkken oyun tuşları çalışmaz (`fbOpen`). Yazı alanı 500 harfle sınırlı: Türkçe harfler bağlantıda uzar ve Windows'ta 2.000 karakteri geçen `mailto:` bağlantısı açılmayabilir. Yeni bir kişisel bilgi ya da kendiliğinden gönderim ekleme.

**Girdi.** `control` son kullanılanı tutar. `touch` ve `keys` menzildeki düşmana kendiliğinden vurur, `mouse` yalnız tıklanana. `body.touch` sınıfı yazıları ve düzeni cihaza göre değiştirir.

**Ses.** Sesler `DEF` içinde tanımlıdır: `ad: [çeşit sayısı, tepe seviyesi, yankı payı, en kısa aralık, kurucu]`. `AudioSys.play('ad', { x, z })` konum verilince uzaklık ve yönle çalar. Tarayıcı kuralı gereği ses ilk dokunuşta açılır.

**Ayarlar.** `localStorage`: `ashcrypt_best` (rekor), `ashcrypt_gfx` (görüntü), `ashcrypt_isik` (parlaklık), `ashcrypt_ogrendi` (ilk ipuçları gösterildi), `ashcrypt_turler` (hangi düşmanın ipucu gösterildi). Adlarını değiştirirsen oyuncunun rekoru ve ayarı kaybolur. Oyun kodundaki `localStorage` tarayıcınınki değil, en üstte tanımlı sarmalayıcıdır: depo kapalı ya da doluyken hata atmaz.

**Koşu kaydı.** Dört yer var: `auto`, `k1`, `k2`, `k3`. Bir kayıt düz veridir: `{ slot, v, savedAt, hero, run, player, floor }`.

- `hero` karakterin koşudan ayrı bilgisidir (`state.hero`, `newHero`). Karaktere kalıcı bir şey eklenecekse yeri orasıdır.
- `run`, `player` ve düşmanlar `plain` ile alınır: `RUN_SKIP`, `PLAYER_SKIP`, `ENEMY_SKIP` dışındaki bütün düz alanlar kendiliğinden kaydolur ve geri gelir. Üç boyutlu nesneler düşer, `placeSave` onları yeniden kurar.
- `floor` haritanın kendisidir, tohum yoktur. Merdiveni tutan `floor.boss` sırasıyla hatırlanır. `buildFloor(saved)` yalnız taşı kurar (süs haritadan türediği için aynı çıkar), içini `placeSave` doldurur.
- Asıl depo Dexie (`ashcrypt` veritabanı, `saves` tablosu). Evre değişimlerinde, elle kayıtta ve sayfadan çıkarken aynı kayıt `localStorage`'a da (`ashcrypt_kayit_<yer>`) yazılır, çünkü kapanan sekmede yalnız o yazma kesin biter. Açılışta yeni olan geçerlidir.
- Silinen kayıt `empty: true` ile yazılır. Satırı gerçekten silme: öbür depodaki eski kopya geri gelir.
- Otomatik kaydı tek yer başlatır: `animate` içindeki `saveTick`. Yeni bir kayıt anı gerekiyorsa oradaki `key`'e ekle.

## Uyulacak kurallar

**Oynanış**

- Her saldırı vurmadan önce hem bedende hem yerde haber verir. Yerdeki işaret, vuruşun gerçekten değdiği yerle aynı olmalı.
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

**Yeni düşman.** Dokunulacak yerler, hepsi `index.html` içinde:

1. `BALANCE.enemies`: sayılar ve ad
2. `ENEMY_DEFS` ve `ENEMY_LOOK`: beden, boy, renk. Şekli olan parça sayısı en çok 13 (`RIG_MAX`, gölgelendiricideki `uB[13]`)
3. `animRig`: yürüyüş ve saldırı duruşu
4. Bölüm 8'de yeni bir davranış fonksiyonu ve `updatePlaying` içindeki düşman dalına bir satır
5. `FX` içindeki `EYES`: karanlıkta görünen ilk işaret
6. `DEF`: saldırı öncesi sesi. `hitReact`, `damageEnemy` ve `finishDeath` içindeki tür ayrımları
7. `BALANCE.depth` içindeki `mix` (ve ilk çıktığı katta `intro`): ortaya çıkması
8. `KIND_TIP`: ilk karşılaşmada görünen bir cümle

**Yeni lanet.** `BALANCE.mutators`'a ekle, `<symbol id="i-…">` simgesini çiz, etkisini `state.mutator === '…'` denetimiyle yaz (`getPlayerStats`, `damagePlayer`, `rollRarity`, `finishDeath`, `updatePlaying` örnek).

**`state`, `player` ya da düşmana yeni alan.** Düz veriyse kayda kendiliğinden girer, bir şey yapma. Kaydolmaması gerekiyorsa (süren efekt, başka nesneye bağ) ilgili `SKIP` listesine ekle. Eski kayıtta bu alan yoktur, o yüzden kod yokluğunda da çalışmalı.

**Kata yeni bir nesne türü** (tuzak, sandık gibi). `state`'teki dizisini `RUN_SKIP`'e, içeriğini `snapshot`'taki `floor`'a, ağını kuran satırı `placeSave`'e ekle. Yeni düşman türü için ek iş yok, `placeSave` onu `spawnEnemy` ile kurar.

**Kaydın biçimini değiştirme.** Eski kayıt açılamayacaksa `SAVE_V`'yi artır ve `goodSave`'e gelmeden eskisini yeni biçime çevir.

**Yeni ses.** `DEF`'e satır ekle, `AudioSys.play` ile çağır.

**Yeni efekt ağı.** `FX` içinde ağı kurmak yetmez, `attach` ve `meshes` listelerine de ekle. Yoksa hesaplanır ama hiç çizilmez.

**Yeni silah.** Üç silah yeri birçok yerde sabittir (`resetPlayer`, `switchWeapon`, `performBasicAttack`, `performSpecial`, `weaponGeo`, HUD sekmeleri, tuşlar). Küçük bir ekleme değildir, önce sor.

## Test

Otomatik test yok. "Çalışıyor" demek için oyunu açıp denemek gerekir.

**Her değişiklikte**

1. Söz dizimi denetimi (yukarıda).
2. Oyunu aç, tarayıcı konsolunda hata olmadığına bak. Açılışta hata olursa ekranı kaplayan bir hata yazısı çıkar (`showFatalError`), oyun sırasındaki hatalar yalnız konsola düşer.
3. Değiştirdiğin şeyi oyunda gör.

**Değişikliğe göre**

| Değişen | Ayrıca dene |
|---|---|
| Kontroller, HUD, ekranlar | 1366x768, 390x844 ve 844x390 boyutları. Dokunma benzetiminde çubuk basılıyken bütün butonlar |
| Dövüş, düşman, denge | Üç mod, üç silah, bir gardiyan dövüşü, dövüş ortasında duraklatma |
| Harita, kat geçişi | Birkaç kat üst üste inme, merdiven ve lanet ekranı, Ana Menü'ye dönüp yeniden başlama |
| Kayıt, `state`, `player`, düşman alanları | Dövüşte, yarı canlı gardiyanda, merdiven açıkken ve lanet ekranında sekmeyi gerçekten kapatıp açma. Dexie engelliyken ve depo kapalıyken açılış. Ölümden sonra Devam Et'in kalkması |
| Görsel | Üç parlaklık, "Düşük" görüntü, karanlıktaki düşmanın gözü ve yerdeki işaretler |
| Ses | İlk dokunuşta açılma, `M`, sekme arka plandayken susma |

**İç değerlere ulaşma.** Bütün kod `window.onload` içinde kapalıdır, konsoldan `state` ya da `startRun` görünmez. Depodaki dosyaya dokunmadan, geçici bir kopyaya kanca ekle:

```bash
D=$(mktemp -d) && python3 - "$D" <<'PY' && python3 -m http.server 8001 --bind 127.0.0.1 --directory "$D"
import sys
s = open('index.html', encoding='utf8').read()
yer = '// Boot Menu'
assert s.count(yer) == 1
kanca = 'window.__G = { state, player, BALANCE, GFX, startRun, buildFloor, spawnEnemy, spawnLoot, spawnStairs, damageEnemy, damagePlayer, performDash };\n    '
open(sys.argv[1] + '/index.html', 'w', encoding='utf8').write(s.replace(yer, kanca + yer))
PY
```

Sonra konsolda örneğin `__G.startRun('quick')`, `__G.spawnStairs(__G.player.x + 1, __G.player.z)`. Aynı haritayı tekrar kurmak için `startRun`'dan önce `Math.random`'ı tohumlu bir üreteçle değiştir. Kancayı `index.html`'e ekleyip commit etme.

**Ekran kartı olmayan makinede** yazılım çizimi bir kareyi yüzlerce milisaniyeye çıkarır ve oyun ağır çekime girer. Orada ölçülen hız gerçek cihazı göstermez, yalnız iki sürümü karşılaştırmaya yarar.

**Henüz denenmemiş olanlar:** gerçek iPhone ya da Android telefon, gerçek ekran kartında hız, seslerin kulağa gelişi. Bunları denemediysen denemiş gibi yazma.

## Tuzaklar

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
| Bölüm, sistem, kural, tuzak, test yolu | `AGENTS.md` |
| Stil, renk, oda, ses anlayışı, görsel performans, kaynak ya da lisans | `SANAT.md` |
| Yalnız Claude Code'a özgü çalışma biçimi | `CLAUDE.md` |

Bir bilgiyi tek yerde tut, diğerlerinden oraya bağlantı ver.
