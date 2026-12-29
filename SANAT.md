# ASHCRYPT sanat yönü: "Köz ve Kül"

Selçuklu taş oymacılığı ile linol baskının buluşması. Karanlık siyah mürekkeptir: ışık değmeyen yerde dünya siyah üstüne ince beyaz gravür çizgisidir, köz ışığı değince renkli baskıya döner.

## Kurallar

- **Biçim:** sivri kemer, sekiz köşeli yıldız, konik külah, yukarı doğru sivrilen siluetler. Düz kutu bırakma; taşlar pahlı ve düzensiz.
- **Işık:** hareketli ışık kahramanın sırtındaki mangaldan gelir, gölgeler gerçek görüş hattıdır. Duvar meşaleleri kat başında ışık haritasına pişirilir.
- **Çizgi:** konturlar derinlik tamponundan çıkar. Işıkta siyah, karanlıkta soluk kemik rengi.
- **Yazı:** başlıklar Grenze Gotisch, metin Grenze.

| Renk | Kod | Anlamı |
|---|---|---|
| Mürekkep | `#0b0910` | boşluk, kontur |
| Kemik | `#efe2c6` | yazı, iskelet |
| Köz | `#ff7a1f` | kahraman ve onun etkisi |
| Turkuaz çini | `#35e0cf` | ölüler, büyü, merdiven |
| Zincifre | `#ff3a24` | tehlike alanı, hasar |
| Kök boya | `#9c2a22` | kilim, kalkan |

## Kod haritası (`index.html`)

- **A:** palet, geometri birleştirici (`Sculpt`), ortak gölgelendirici, görüş gölgesi, ışık haritası, son işlem
- **B:** zindan (döşeme, duvar gözleri, kilim ve mozaik, alevler, sütun, küp, sunak, merdiven)
- **C:** karakterler ve animasyon (`HERO_DEFS`, `ENEMY_DEFS`, `animRig`)
- **D:** efektler (`FX`), mermiler, ganimet
- **E:** oyunla görselin bağlandığı yer, kapak sahnesi

Görsel kod kendi rastgele sayı üretecini kullanır (`artRnd`), `Math.random` sırasını etkilemez. Paylaşılan modeller `GEO` içinde bir kez üretilir, kata özel her şey `clearWorld` içinde boşaltılır.

Görüntü kalitesi menüden ve duraklat ekranından seçilir. "Otomatik", kare süresi 25 ms'yi aşınca bir kademe iner.

## Kaynaklar ve lisanslar

- Modeller, dokular, simgeler ve efektler: tamamı bu dosyada kodla üretilir, dışarıdan varlık yok.
- Grenze ve Grenze Gotisch (Omnibus-Type): SIL Open Font License 1.1, Google Fonts üzerinden yüklenir.
- Three.js r128: MIT, cdnjs üzerinden yüklenir (önceden olduğu gibi).
