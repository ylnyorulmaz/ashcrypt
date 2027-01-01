# ASHCRYPT

Tarayıcıda oynanan, izometrik bir zindan aksiyon oyunu. Mezarların yarısı boş, biri ölüleri topluyor. Ölünü çaldılar; sen de bir fenerle geri almaya iniyorsun.

**Oyna:** <https://ylnyorulmaz.com/ashcrypt/>

- Telefonda ve bilgisayarda, kurulum olmadan oynanır. Dikey ve yatay ekranı destekler.
- Koşular kısa: 2 kat, 4 kat ya da ölene kadar.
- Odaların yeri, düşmanlar ve ganimet her seferinde rastgele kurulur.
- Koşun kendiliğinden kaydedilir. Tarayıcıyı kapatıp ertesi gün açınca aynı katta, aynı yerden sürer.
- Modeller, dokular, sesler ve müzik koddan üretilir. Depoda hiç resim ya da ses dosyası yok.
- Oyunun dili Türkçe.

## Çalıştırma

Derleme adımı ve kurulacak paket yok. Depoyu indir, `index.html` dosyasını çift tıkla.

Telefondan denemek ya da yayındakine benzer bir ortam için küçük bir sunucu yeter:

```bash
git clone https://github.com/ylnyorulmaz/ashcrypt.git
cd ashcrypt
python3 -m http.server 8000
```

Sonra bilgisayarda `http://localhost:8000`, aynı ağdaki telefonda `http://<bilgisayarın-ip-adresi>:8000` adresini aç.

**Gerekenler:**

- **İnternet:** Three.js jsDelivr'dan, yazı tipi Google Fonts'tan yüklenir. Three.js inmezse oyun açılmaz. Kayıt için kullanılan Dexie de jsDelivr'dan gelir, o inmezse oyun açılır ve kayıt `localStorage`'da sürer.
- **WebGL 2 ve import map destekleyen güncel bir tarayıcı:** iPhone ve iPad'de iOS 16.4 ya da üstü.

## Nasıl oynanır

Her katta merdiveni tutanı bul ve yen: üst katlarda iri bir **bekçi**, en altta **Mahzen Gardiyanı**. Başlangıca en uzak odada bekler, ölünce merdiven açılır. İnmeden önce iki lanetten birini seçersin, lanet bir sonraki kat boyunca sürer. Hızlı ve Standart'ta son kattaki gardiyanı yenince koşuyu kazanırsın.

### Modlar

| Seçim | Kat | Süre |
|---|---|---|
| 3 dakika | 4 | Sayaç. Dolunca devam sorulur |
| 7 dakika | 4 | Sayaç. Dolunca devam sorulur |
| Sonsuz İniş | sınırsız | yok, ölene kadar |

3 dakika ve 7 dakika aynı katları, aynı zorlukla oynar. Süre yalnız sayaçtır: dolunca oyun durur, devam edersen aynı yerden sürer. Duraklatınca sayaç da durur. Eski Hızlı kayıtlar kendi 2 katını korur.

Derine indikçe düşman sayısı, çeşidi ve gücü birlikte artar. İlk kat öğreticidir ama karşılaşmayı aratmaz: koridorlarda da düşman çıkar. Yakın odalar daha tenha, bekçiye yaklaştıkça odalar daha kalabalık ve daha çeşitli olur. Yeni bir tür ilk kez tek başına çıkar.

| Standart | Oda başına | Yeni gelen | Merdiveni tutan | Can | Hasar |
|---|---|---|---|---|---|
| 1. kat | 3-5 | Savrulan, Kefenli | Kefenli Bekçi | %80 | %75 |
| 2. kat | 4-6 | Kör Okçu, Sürünen, tuzak odalar | Kör Okçu Bekçi | %110 | %100 |
| 3. kat | 5-7 | Şişkin, Kapak Taşıyan, seçkinler, pusu | Kapak Taşıyan Bekçi | %140 | %112 |
| 4. kat | 5-8 | Ağıtçı | Mahzen Gardiyanı | %180 | %145 |

- **Sonsuz:** dört katla başlar, sonra her katta can 28, hasar 18 puan artar ve odalar yavaşça kalabalıklaşır (en çok 9), seçkinler sıklaşır. Gardiyan dört katta bir çıkar.

Ganimet de her katta %18 güçlenir.

### Kontroller

| Ne yapar | Bilgisayar | Telefon |
|---|---|---|
| Yürü | `W` `A` `S` `D`, ok tuşları ya da yere tıkla | Oyun alanına dokun ve sürükle |
| Vur | Düşmana tıkla. Tuşlarla yürürken menzile girince kendiliğinden vurur | Menzile girince kendiliğinden |
| Koşarak git | Çift tık (hazırsa önce atılır) | yok |
| Kaçın | `Boşluk` | **KAÇIN** |
| Özel yetenek | Sağ tık ya da `Shift` | Büyük buton |
| İksir | `Q` | **İKSİR** |
| Silah değiştir | `1` `2` `3` `4` | Silah sekmeleri |
| Kuşan, kaldır, sunağı kullan, merdivenden in | `E` | Karttaki ilk buton |
| Elindeki şamdanı ya da fıçıyı bırak | Sağ tık ya da `Shift` | **BIRAK** (büyük buton) |
| Yerdeki eşyayı altına çevir | `F` | **ALTIN YAP** |
| Duraklat | `Esc` | Üstteki duraklat butonu |
| Bütün katın haritası | `M` | Küçük haritaya dokun |
| Sesi kapat ya da aç | `N` | Üstteki ses butonu |
| Yakınlaş, uzaklaş | Tekerlek | İki parmakla kıstır |
| Sağa sola bak | Orta tuşu basılı tutup sürükle. Bırakınca bakış yerine döner | İki parmağı yana kaydır. Bırakınca bakış yerine döner |

Kaçın gittiğin yöne atılır. Durduğunda yakındaki düşmanlardan uzağa atılır. Atılırken kısa bir an hasar almazsın.

### Harita

Sağ üstteki küçük harita yakın çevreni, gördüğün düşmanları ve kenarda bekçinin yönünü gösterir. Bekçi yenilince aynı işaret merdivenin yönüne döner. Büyük harita bütün katın kömürle çizilmiş planıdır: yalnız gezdiğin yer, bulduğun sunaklar, tuzaklar, gördüğün bekçi ve merdiven görünür. Göz Sunağı katı açınca bekçi de görünür. Açıkken oyun durur.

### Silahlar

İlk dördü baştan sende, istediğin an geçersin. Yay sırtında asılı durur, `4` ile ele alırsın. Küreği ilk odada yerde bulursun, baltanın yerini alır. Gürz kılıcın yerini, Teber baltanın yerini, Kaburga Arbaleti yayın yerini paylaşır; yerde bulununca o yerdeki silahın yerine geçer.

Vuruşların yirmide biri kritiktir: hasar artar, ekran kısa titrer. Yirmide biri ıskadır: vuruş boşa gider, kısa süre yeniden vuramazsın ve o sırada daha çok hasar alırsın.

| Silah | Hasar | Saniyede vuruş | Menzil | Özel yetenek |
|---|---|---|---|---|
| Kılıç & Kalkan | 14-18 | 1,65 | 2,35 | **Kalkan:** yakındakileri iter ve sersemletir (4,5 sn) |
| Cellat Baltası | 24-32 | 0,95 | 2,75 | **Kasırga:** 1,5 saniye dönerek vurur (5,5 sn) |
| Köz Asası | 16-21 | 1,30 | 9,2 | **Alev:** çevredekilere vurur ve yakar (5 sn) |
| Mezarcı Küreği | 25-33 | 0,95 | 2,6 | **Göm:** önündekileri ezer ve sersemletir, canı %30'un altına ineni toprağa gömer (5 sn) |
| Gürz | 18-24 | 1,15 | 2,2 | **İn:** yere iner, yakındakileri sersemletir (5 sn) |
| Teber | 20-28 | 1,05 | 3,15 | **Çek:** öndekini kendine çeker ve keser (5,2 sn) |
| Mezar Yayı | 12-16 | 1,42 | 10,6 | **Üç ok:** yelpaze gibi üç ok atar (5,2 sn) |
| Kaburga Arbaleti | 22-28 | 0,78 | 9,4 | **Del:** cıvata sıradaki ölülerden geçer (5,6 sn) |

Parantezdeki süre, yeteneğin yeniden dolma süresidir. Gardiyan sersemlemez. Kürek Kefenliye %35 fazla vurur ve her vuruşta savurur. Bekçi ve gardiyan gömülmez, gömülen Şişkin patlamaz.

### Eline ne geçerse

İkisi de elindeki silahın yerine geçer, bırakınca ya da bitince silahına dönersin. Güçleri o anki silahından gelir, bu yüzden aşağıda da işe yararlar.

- **Şamdan:** odalarda yanar. Vurduğunu tutuşturur, çevreni aydınlatır, 8 vuruşta kırılır.
- **Fıçı:** tahta fıçıyı kaldır ve düşmana fırlat. Düştüğü yerdeki herkesi 1,5 saniye sersemletir, Kapak Taşıyan'ın kapağını da aşar. Toprak küpler kaldırılmaz, eskisi gibi kırılır.

### Ustalık

Neyi kullanırsan onda gelişirsin: kılıç, balta, kürek, asa, yay, arbalet, şamdan ve fıçı ayrı sayılır. Beş kademe var (Eli yatkın, Kalfa, Usta, Azılı, Efsane), her biri o şeyle verdiğin hasarı %3 artırır. Kademelerin duraklat ve bitiş ekranında yazar.

Ustalık karakterine aittir. Ölünce eşyan gider, ustalığın kalır: **Tekrar Oyna** aynı karakterle başlar. Sıfırdan başlamak için yeni bir karakter aç.

### Karakterler

Menüdeki **Karakterler**'den istediğin kadar karakter açarsın. Her birinin adı, ustalığı, süren koşusu ve elle kayıtları ayrıdır: birini yarıda bırakıp öbürüyle devam edebilirsin. Adını oradan sonradan da değiştirirsin.

Yeni karakter açarken üçünden birini seçersin. Dövüşleri aynıdır; fark görünüşte ve niye indiklerinde durur.

| Kim | Niye iniyor |
|---|---|
| **Şövalye** | Kardeşini arıyor |
| **Terzi** | Kefenleri kendi dikmiş. Düşmanların üstünde kendi dikişini görüyor |
| **Tabutçu** | Sırtındaki tabut boş. İçindekini geri getirecek |

### Düşmanlar

Her saldırı vurmadan önce haber verir: beden gerilir, gözler kızarır, yerde kırmızı bir halka ya da çizgi belirir. İşaretin dışına çıkarsan vurulmazsın.

| Düşman | Ne yapar | Ne yapmalı |
|---|---|---|
| **Savrulan** | Kefenliden küçük ve hızlıdır. Kısa bir halka gösterir, sonra atılır | Halkadan çık |
| **Kefenli** | Yaklaşır, önündeki halkaya vurur | Halkadan çık, sonra vur |
| **Kör Okçu** | Uzaktan ok atar, yaklaşınca geri çekilir | Çizgi belirince yana çekil, son anda nişanı değiştiremez |
| **Şişkin** | Dibine gelince fitili yanar ve patlar. Öldürürsen de kısa süre sonra patlar | Uzaklaş. Patlama diğer düşmanlara da zarar verir |
| **Sürünen** | Alçaktan hızlı gelir, durur ve dümdüz atılır | Çizgiden yana çekil. Iskalayınca bir saniye yerde kalır |
| **Kapak Taşıyan** | Önünde mezar kapağı tutar, önden gelen vuruşun dörtte biri geçer. Kapağı kaldırıp geniş bir halkaya indirir | Kapağı kaldırınca ve indirince vur ya da arkasına dolan, yavaş döner. Kalkan ve Kasırga kapağı aşar |
| **Ağıtçı** | Uzak durur. Durduğun yerden eller çıkarır, ağlayarak ölü kaldırır (en çok iki) | Yürümeye devam et ve önce ona koş. Vurulunca ağıtı kesilir |
| **Seçkin** | Herhangi bir türün közle parlayan irisi. Kefenli, Sürünen ve Kapak Taşıyan art arda iki kez vurur, Okçu üç ok atar, Şişkin daha geniş patlar, Ağıtçı üç yerden el çıkarır | İkinci vuruşu bekle. Her zaman eşya bırakır |
| **Bekçi** | Bir Kefenli, Kör Okçu ya da Kapak Taşıyan'ın irisi. Canı üç kat, halkası daha geniş | Silahını daha yavaş kaldırır, uyarıyı görünce çekil |
| **Mahzen Gardiyanı** | Darbe, çevreye saçılan köz küreleri ve sıçrayış | Canı yarıya inince hızlanır ve iki Kefenli çağırır |

### Pusu

3. kattan sonra (Hızlı'da 2. katta) bir oda boş görünür. İçine girince yer kıpırdar, kırmızı halkalar yanar ve ölüler halkalardan çıkar. Halkalardan uzak dur. Hepsi düşünce odanın ortasında eşya kalır.

### Tuzak odalar

Bazı yerlerin kendisi tehlikedir. Fenerde görünürler, zarar başlamadan önce yer kızarır. Düşmanı üstüne çekip canını kırabilir, sonra işi sen bitirirsin.

| Tuzak | Nerede | Ne yapar | Ne yapmalı |
|---|---|---|---|
| **Yer mumu** | Duvar dibi, ilk kattan | Üstünde duranı hafif yakar | Alevin içinden geçme, düşmanı üstüne sür |
| **Köz yatağı** | Kül, kemik ve mezar odası | Belli bir alanda sana ve ölülere hafif hasar verir | Kenardan dolaş, kovalayanı içine çek |
| **Ölü sarmaşık** | Mezar odası, 2. kattan | Ayağına dolanır, 1 saniye sonra sıkar | İki kez vur ya da Kaçın. Kürek, şamdan, fıçı ve özel yetenekler tek seferde söker |
| **Kara çamur** | Yıkama odası, 2. kattan | 1,5 saniye sonra can alır ve ortadaki gidere çeker | Kıyıya yürü ya da Kaçın. Düşmanı içine çek |

Bir yere tıklayınca kahraman tuzağın çevresinden dolaşır. Çamurun içine tıklarsan basar, sarmaşığa tıklarsan gidip keser.

### Eşyalar

- **Nadirlik:** beyaz, mavi (bir ek özellik) ve sarı (iki ek özellik ve bir benzersiz güç). Bekçi ve gardiyan her zaman sarı eşya düşürür.
- **Benzersiz güçler:** vuruşta can çalma, atılınca alev izi bırakma, kritik vuruşta sıçrayan kıvılcım, ölen düşmandan saçılan kemik.
- **Yer:** dört silah yeri (kürek ile balta, arbalet ile yay aynı yeri paylaşır), bir de yüzük. Yenisini kuşanınca eskisi kaybolur.
- **İksir:** üç tane ile başlarsın, her biri en yüksek canının %45'ini doldurur. Küp ve fıçılardan da çıkar.
- **Altın:** şimdilik yalnız birikir, harcanacak yeri yok ve skora girmez. Bazı oda köşelerinde de altın ya da iksir durur; yaklaşınca alınır.
- **Kat içi:** başlangıca yakın odalar daha tenha, bekçiye yakın odalar daha kalabalık, daha çeşitli ve biraz daha dayanıklıdır. Koridorlarda da karşılaşma olur. Temizlenen oda yeniden dolmaz.

### Sunaklar

Katın ortalarındaki bir odada, diz çökmüş bir kefenli olarak durur. Hangisinin çıkacağı rastgeledir.

| Sunak | Etkisi |
|---|---|
| Kan Sunağı | Canı tamamen doldurur, 1 iksir verir |
| Köz Sunağı | 25 saniye %30 fazla hasar |
| Göz Sunağı | Kat haritasını açar, 35 saniye %25 daha uzağı görürsün |

### Lanetler

| Lanet | Etkisi |
|---|---|
| Kör Karanlık | Fener kısalır, sarı eşya şansı artar |
| Patlayan Ölüler | Ölen düşman patlar. Canın, altının ve hasarın artar |
| Kanlı Acele | Sen ve düşmanlar hızlanırsınız |
| Hazine Laneti | Daha sert vurulursun, altın ve eşya şansı artar |
| Uzun Alev | Fener uzar, düşmanların canı artar |

1. kat lanetsizdir. 2. kattan itibaren inişte beş lanetten ikisi gelir. Sayılar kata göre büyür; kart o katın değerini yazar.

### Skor

Düşman öldürmek 25 puan ve seri başına 5 puan, seçkin 75, bekçi 200, gardiyan 500 puan verir. Seçilen süre dolmadan ölen düşman ayrıca tempo puanı verir: 3 dakikada 15, bekçi ve gardiyan 120; 7 dakikada 8 ve 60. Süre dolduktan sonra tempo puanı gelmez. Ağıtçının kaldırdığı ölüler puan ve ganimet vermez. Seri 4 saniye içinde yeni bir öldürme ister ve altını en çok %150 artırır. En yüksek skor üç seçimde ortaktır ve tarayıcında saklanır.

## Ayarlar

İkisi de menüde ve duraklat ekranında, basınca sıradaki seçeneğe geçer. Seçimin hatırlanır.

- **Görüntü:** Otomatik, Yüksek, Orta, Düşük. Otomatik, çözünürlüğü cihazın hızına göre ayarlar.
- **Parlaklık:** Normal, Açık, Çok açık. Aydınlık bir yerde oynarken işe yarar.

Rekor, ayarlar ve ilk oyun ipuçlarının gösterilip gösterilmediği yalnız kendi tarayıcında (`localStorage`) durur.

## Kayıt

- **Otomatik:** beş saniyede bir, kat değişince, merdiven açılınca, duraklatınca ve sayfadan çıkarken. Menüdeki **Devam Et** aynı karaktere, aynı kata ve aynı yere döner: canın, eşyaların, düşmanların kalan canı, açtığın harita ve yerdeki ganimet olduğu gibi durur.
- **Elle:** duraklat ekranındaki **Kaydet / Yükle** ile, istediğin kadar. Kayıtlar o karaktere aittir. Yükleme menüden ve ölüm ekranından da yapılır.
- **Karakter başına bir süren koşu:** başka karaktere geçmek öbürünün koşusuna dokunmaz. **Yeni Koşu** yalnız seçili karakterin süren koşusunun yerini alır, elle kaydettiklerin kalır.
- **Eski bir kaydı yükleyince** koşu o ana döner, ustalık ve isim geri gitmez.
- **Ölünce ya da kazanınca** otomatik kayıt silinir, çünkü koşu bitmiştir. Elle kaydettiklerin kalır ve yeniden yüklenebilir.
- **Dövüşün ortasında kapatırsan** dövüşe dönersin: havadaki oklar ve yarım kalmış saldırılar silinir, 1,5 saniye hasar almazsın. Telefon tarayıcıyı habersiz öldürürse en çok son beş saniye kaybolur.
- **Lanet ekranında kapatırsan** aynı iki lanet gelir.

Kayıtlar yalnız o cihazda ve o tarayıcıda durur, başka cihaza geçmez. Site verilerini silersen giderler. Gizli sekmede sekmeyle birlikte silinir. Safari, uzun süre açılmayan sitelerin verisini kendiliğinden silebilir.

## Geri bildirim

Ana menüde, duraklat ekranında ve bitiş ekranında **Geri bildirim** var. Yorumunu yazarsın, altında eklenecek bilgileri görürsün: mod, kat, silah, lanet, koşunun nasıl bittiği, ekran boyutu, görüntü ayarları, tarayıcı ve varsa oyunun son hataları.

Oyun kendiliğinden bir şey göndermez. **E-postada aç** metni e-posta uygulamanda hazır açar, göndermek sana kalır. **Metni kopyala** ile başka bir uygulamadan da yollayabilirsin.

## Bir şey bozulursa

- Oyunun bir parçası hata verirse koşu sürmeye çalışır. Sürdüremezse **Fener söndü** ekranı açılır ve birkaç saniye önceki kayıttan devam edebilirsin.
- Tarayıcı kayda izin vermiyorsa oyun bunu bir kez söyler.
- Son olaylar yalnız kendi tarayıcında tutulur (son 40 satır). Adresin sonuna `?log` eklersen hepsi tarayıcı konsolunda da görünür.

## Proje düzeni

| Dosya | İçinde ne var |
|---|---|
| `index.html` | Arayüz ve ekranlar, diğer dosyaları sırayla yükler |
| `js/` | Oyun mantığı, görseller ve ses. `denge.js` bütün denge sayılarını tutar |
| `css/` | Yerleşim ve renkler |
| `SANAT.md` | "Zifir" sanat yönü: ışık, renk, yazı, ses ve performans kuralları |
| `AGENTS.md` | Kodda çalışacak yapay zekâ araçları ve geliştiriciler için kılavuz |
| `CLAUDE.md` | Claude Code'a özel notlar, `AGENTS.md`'yi içeri alır |

Düz JavaScript, [Three.js](https://threejs.org/) 0.187.0 ve kayıt için [Dexie](https://dexie.org/) 4.4.7 kullanır. Koda dokunacaksan önce [AGENTS.md](AGENTS.md)'yi, görüntüye ya da metne dokunacaksan [SANAT.md](SANAT.md)'yi oku.

## Durum ve bilinen eksikler

- Dokunmatik kontroller masaüstünde benzetimle denendi. Gerçek telefonda ve gerçek ekran kartında hız ölçülmedi, seslerin kulağa gelişi değerlendirilmedi.
- Zorluk eğrisi botla ölçüldü, insan eliyle denenmedi.
- Kayıt masaüstü Chromium'da, telefon boyutları benzetilerek denendi. Gerçek iPhone'da ve Safari'de denenmedi.
- Otomatik test yok.

## Lisanslar

Depoda henüz bir lisans dosyası yok. Oyunun yüklediği üç dış kaynak:

- **Three.js:** MIT
- **Dexie:** Apache 2.0
- **Grenze** (Omnibus-Type): SIL Open Font License 1.1
