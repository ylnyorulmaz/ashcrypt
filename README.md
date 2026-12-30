# ASHCRYPT

Tarayıcıda oynanan, izometrik bir zindan aksiyon oyunu. Mezarların yarısı boş, biri ölüleri topluyor ve sen elinde bir fenerle aşağı iniyorsun.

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

Her katta **Mahzen Gardiyanı**'nı bul ve yen. O ölünce merdiven açılır. İnmeden önce iki lanetten birini seçersin, lanet bir sonraki kat boyunca sürer. Hızlı ve Standart'ta son kattaki gardiyanı yenince koşuyu kazanırsın.

### Modlar

| Mod | Kat | Menüde yazan süre |
|---|---|---|
| Hızlı Koşu | 2 | ~3 dk |
| Standart Koşu | 4 | ~7 dk |
| Sonsuz İniş | sınırsız | yok, ölene kadar |

Her katta düşmanların canı %28, hasarı %20 artar (ilk kattaki değere göre). Ganimet de güçlenir.

### Kontroller

| Ne yapar | Bilgisayar | Telefon |
|---|---|---|
| Yürü | `W` `A` `S` `D`, ok tuşları ya da yere tıkla | Oyun alanına dokun ve sürükle |
| Vur | Düşmana tıkla. Tuşlarla yürürken menzile girince kendiliğinden vurur | Menzile girince kendiliğinden |
| Koşarak git | Çift tık (hazırsa önce atılır) | yok |
| Kaçın | `Boşluk` | **KAÇIN** |
| Özel yetenek | Sağ tık ya da `Shift` | Büyük buton |
| İksir | `Q` | **İKSİR** |
| Silah değiştir | `1` `2` `3` | Silah sekmeleri |
| Kuşan, sunağı kullan, merdivenden in | `E` | Karttaki ilk buton |
| Yerdeki eşyayı altına çevir | `F` | **ALTIN YAP** |
| Duraklat | `Esc` | Üstteki duraklat butonu |
| Sesi kapat ya da aç | `M` | Üstteki ses butonu |

Kaçın gittiğin yöne atılır. Durduğunda yakındaki düşmanlardan uzağa atılır. Atılırken kısa bir an hasar almazsın.

### Silahlar

Üçü de baştan sende, istediğin an geçersin.

| Silah | Hasar | Saniyede vuruş | Menzil | Özel yetenek |
|---|---|---|---|---|
| Kılıç & Kalkan | 14-18 | 1,65 | 2,35 | **Kalkan:** yakındakileri iter ve sersemletir (4,5 sn) |
| Cellat Baltası | 24-32 | 0,95 | 2,75 | **Kasırga:** 1,5 saniye dönerek vurur (5,5 sn) |
| Köz Asası | 16-21 | 1,30 | 9,2 | **Alev:** çevredekilere vurur ve yakar (5 sn) |

Parantezdeki süre, yeteneğin yeniden dolma süresidir. Gardiyan sersemlemez.

### Düşmanlar

Her saldırı vurmadan önce haber verir: beden gerilir, gözler kızarır, yerde kırmızı bir halka ya da çizgi belirir. İşaretin dışına çıkarsan vurulmazsın.

| Düşman | Ne yapar | Ne yapmalı |
|---|---|---|
| **Kefenli** | Yaklaşır, önündeki halkaya vurur | Halkadan çık, sonra vur |
| **Kör Okçu** | Uzaktan ok atar, yaklaşınca geri çekilir | Çizgi belirince yana çekil, son anda nişanı değiştiremez |
| **Şişkin** | Dibine gelince fitili yanar ve patlar. Öldürürsen de kısa süre sonra patlar | Uzaklaş. Patlama diğer düşmanlara da zarar verir |
| **Mahzen Gardiyanı** | Darbe, çevreye saçılan köz küreleri ve sıçrayış | Canı yarıya inince hızlanır ve iki Kefenli çağırır |

### Eşyalar

- **Nadirlik:** beyaz, mavi (bir ek özellik) ve sarı (iki ek özellik ve bir benzersiz güç). Gardiyan her zaman sarı eşya düşürür.
- **Benzersiz güçler:** vuruşta can çalma, atılınca alev izi bırakma, kritik vuruşta sıçrayan kıvılcım, ölen düşmandan saçılan kemik.
- **Yer:** her silah türü için bir yer, bir de yüzük. Yenisini kuşanınca eskisi kaybolur.
- **İksir:** üç tane ile başlarsın, her biri en yüksek canının %45'ini doldurur. Küp ve fıçılardan da çıkar.
- **Altın:** şimdilik yalnız sayılır, harcanacak yeri yok ve skora girmez.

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
| Kör Karanlık | Fener menzili %30 azalır, sarı eşya şansı neredeyse iki katına çıkar |
| Patlayan Ölüler | Ölen her düşman patlar, altın ve hasarın %35 artar |
| Kanlı Acele | Sen ve düşmanlar %25 hızlanırsınız |
| Hazine Laneti | %25 fazla hasar alırsın, altın ve eşya şansı yaklaşık %60 artar |

### Skor

Düşman öldürmek 25 puan ve seri başına 5 puan, gardiyan 500 puan verir. Seri 4 saniye içinde yeni bir öldürme ister ve altını en çok %150 artırır. En yüksek skor üç modda ortaktır ve tarayıcında saklanır.

## Ayarlar

İkisi de menüde ve duraklat ekranında, basınca sıradaki seçeneğe geçer. Seçimin hatırlanır.

- **Görüntü:** Otomatik, Yüksek, Orta, Düşük. Otomatik, çözünürlüğü cihazın hızına göre ayarlar.
- **Parlaklık:** Normal, Açık, Çok açık. Aydınlık bir yerde oynarken işe yarar.

Rekor, ayarlar ve ilk oyun ipuçlarının gösterilip gösterilmediği yalnız kendi tarayıcında (`localStorage`) durur.

## Kayıt

- **Otomatik:** beş saniyede bir, kat değişince, merdiven açılınca, duraklatınca ve sayfadan çıkarken. Menüdeki **Devam Et** aynı karaktere, aynı kata ve aynı yere döner: canın, eşyaların, düşmanların kalan canı, açtığın harita ve yerdeki ganimet olduğu gibi durur.
- **Elle:** duraklat ekranındaki **Kaydet / Yükle** ile üç yer. Yükleme menüden ve ölüm ekranından da yapılır.
- **Yeni Oyun:** yeni bir karakterle en baştan başlar. Otomatik kaydın yerini alır, elle kaydettiklerin kalır.
- **Ölünce ya da kazanınca** otomatik kayıt silinir, çünkü koşu bitmiştir. Elle kaydettiklerin kalır ve yeniden yüklenebilir.
- **Dövüşün ortasında kapatırsan** dövüşe dönersin: havadaki oklar ve yarım kalmış saldırılar silinir, 1,5 saniye hasar almazsın. Telefon tarayıcıyı habersiz öldürürse en çok son beş saniye kaybolur.
- **Lanet ekranında kapatırsan** aynı iki lanet gelir.

Kayıtlar yalnız o cihazda ve o tarayıcıda durur, başka cihaza geçmez. Site verilerini silersen giderler. Gizli sekmede sekmeyle birlikte silinir. Safari, uzun süre açılmayan sitelerin verisini kendiliğinden silebilir.

## Proje düzeni

| Dosya | İçinde ne var |
|---|---|
| `index.html` | Oyunun tamamı: stil, arayüz, oyun mantığı, görseller ve ses |
| `SANAT.md` | "Zifir" sanat yönü: ışık, renk, yazı, ses ve performans kuralları |
| `AGENTS.md` | Kodda çalışacak yapay zekâ araçları ve geliştiriciler için kılavuz |
| `CLAUDE.md` | Claude Code'a özel notlar, `AGENTS.md`'yi içeri alır |

Düz JavaScript, [Three.js](https://threejs.org/) 0.187.0 ve kayıt için [Dexie](https://dexie.org/) 4.4.7 kullanır. Koda dokunacaksan önce [AGENTS.md](AGENTS.md)'yi, görüntüye ya da metne dokunacaksan [SANAT.md](SANAT.md)'yi oku.

## Durum ve bilinen eksikler

- Dokunmatik kontroller masaüstünde benzetimle denendi. Gerçek telefonda ve gerçek ekran kartında hız ölçülmedi, seslerin kulağa gelişi değerlendirilmedi.
- Her katta aynı gardiyan çıkar ve bazen başlangıç odasına yakın olur.
- "Patlayan Ölüler" lanetinin patlaması yerde önceden işaret vermez.
- Kayıt masaüstü Chromium'da, telefon boyutları benzetilerek denendi. Gerçek iPhone'da ve Safari'de denenmedi.
- Otomatik test yok.

## Lisanslar

Depoda henüz bir lisans dosyası yok. Oyunun yüklediği üç dış kaynak:

- **Three.js:** MIT
- **Dexie:** Apache 2.0
- **Grenze** (Omnibus-Type): SIL Open Font License 1.1
