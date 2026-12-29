# ASHCRYPT sanat yönü: "Köz ve Kül"

Selçuklu taş oymacılığı ile linol baskının buluşması. Karanlık siyah mürekkeptir: ışık değmeyen yerde dünya siyah üstüne ince beyaz gravür çizgisidir, köz ışığı değince renkli baskıya döner.

## Kurallar

- **Biçim:** sivri kemer, sekiz köşeli yıldız, konik külah, yukarı doğru sivrilen siluetler. Düz kutu bırakma; taşlar pahlı ve düzensiz.
- **Işık:** hareketli ışık kahramanın sırtındaki mangaldan gelir, gölgeler gerçek görüş hattıdır. Duvar meşaleleri kat başında ışık haritasına pişirilir.
- **Ay ışığı:** boş zeminlere yıldız ve haç kafesli pencerelerden soluk mor ışık düşer; köz ve turkuazın yanındaki üçüncü ışık rengi budur.
- **Okunurluk:** şövalyenin çevresinde ince bir köz konturu vardır, önüne bir şey geçerse silueti taranarak görünür. Okçular mor giyer, böylece turkuaz ışıkta kaybolmaz.
- **Odalar:** her odanın döşemesi farklıdır: çini odası sekizgen, koridor sepet örgüsü tuğla, köz odası altı yanan taş, mezar odası büyük levha.
- **Çizgi:** konturlar derinlik tamponundan çıkar. Işıkta siyah, karanlıkta soluk kemik rengi.
- **Yazı:** başlıklar Grenze Gotisch, metin Grenze.

| Renk | Kod | Anlamı |
|---|---|---|
| Mürekkep | `#0b0910` | boşluk, kontur |
| Kemik | `#efe2c6` | yazı, iskelet |
| Köz | `#ff7a1f` | kahraman ve onun etkisi |
| Turkuaz çini | `#35e0cf` | ölüler, büyü, merdiven |
| Zincifre | `#ff3a24` | tehlike alanı, hasar |
| Kök boya | `#9c2a22` | kilim, kalkan, pelerin |
| Ay ışığı | `#6f76b8` | kafesten düşen ışık |
| Alacakaranlık | `#6a4f96` | okçular, mezar odası sancakları |

## Ses

Taş oda, kemik, bakır ve tel. Bütün sesler `AudioSys` içinde kodla sentezlenir, kayıt dosyası yoktur.

- **Efektler:** sönümlü kipler (kemik, taş, maden), süzülmüş gürültü (savuruş, alev, kül) ve Karplus-Strong tel. Sık duyulan seslerin 3-6 çeşidi vardır, aynı çeşit art arda çalmaz, perde ve seviye hafifçe oynar. Uzaktaki ses kısılır, yandaki ses yana kayar.
- **Müzik:** Hicaz dizisinde kendi kendini kurar. Sakinken tanbur ve ney, düşman yaklaşınca düyek usulünde bendir, gardiyanda 9/8 aksak kös. Her katta karar perdesi değişir.
- **Miks:** müzik, ortam ve efekt ayrı yollardan sınırlayıcıya gider. Ses ilk dokunuşta açılır, sekme arka plandayken durur.

## Performans

- Bir figürün bütün parçaları tek çizimdir (`makeRig`, parça matrisleri `uB`). Zemin süsleri türüne göre birleşiktir, keşfedilmemiş zindan parçaları çizilmez.
- "Otomatik" görüntü ayarı çözünürlüğü kare süresine göre değiştirir (`GFX_MP` piksel bütçeleri).

## Kod haritası (`index.html`)

- **A:** palet, geometri birleştirici (`Sculpt`), ortak gölgelendirici, görüş gölgesi, ışık haritası, son işlem
- **B:** zindan (döşeme, duvar gözleri, kilim ve mozaik, alevler, sütun, küp, sunak, merdiven)
- **C:** karakterler ve animasyon (`HERO_DEFS`, `ENEMY_DEFS`, `animRig`)
- **D:** efektler (`FX`), mermiler, ganimet
- **E:** oyunla görselin bağlandığı yer, kapak sahnesi

Görsel kod kendi rastgele sayı üretecini kullanır (`artRnd`), `Math.random` sırasını etkilemez. Paylaşılan modeller `GEO` içinde bir kez üretilir, kata özel her şey `clearWorld` içinde boşaltılır.

Görüntü kalitesi menüden ve duraklat ekranından seçilir. "Otomatik", hızlı cihazda ekranın kendi çözünürlüğüne kadar çıkar, kare süresi 21 ms'yi aşınca iner.

## Kaynaklar ve lisanslar

- Modeller, dokular, simgeler, efektler, sesler ve müzik: tamamı bu dosyada kodla üretilir, dışarıdan varlık yok.
- Grenze ve Grenze Gotisch (Omnibus-Type): SIL Open Font License 1.1, Google Fonts üzerinden yüklenir.
- Three.js 0.187.0 (r187): MIT, npm paketinden jsDelivr üzerinden ES modülü olarak yüklenir, sürüm sabittir. Renk yönetimi kapalıdır, çünkü renkler gölgelendiricilerde elle ayarlıdır.
