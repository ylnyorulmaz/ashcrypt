# CLAUDE.md

Claude Code için notlar. Projenin haritası, kuralları, test yolu ve tuzakları AGENTS.md'de ve aşağıdaki satırla buraya da yüklenir. Bu dosyada yalnız Claude Code'a özgü olanlar var, aynı bilgiyi iki yere yazma.

@AGENTS.md

## Göreve göre önce ne okunur

`SANAT.md` kendiliğinden yüklenmez, gerektiğinde oku.

| Görev | Önce oku |
|---|---|
| Görsel, arayüz rengi, oyun içi metin, ses | `SANAT.md` tamamı, sonra ilgili bölüm |
| Dövüş, düşman, denge | `BALANCE`, bölüm 8 ve 9, `updatePlaying` |
| Kontroller, butonlar, ekranlar | Bölüm 12 ve 13, `<style>` içindeki `body.touch` ve `@media` kuralları |
| Kayıt, menü, yeni karakter | Bölüm 15 tamamı, `startRun`, AGENTS.md'de "Koşu kaydı" |
| Harita, oda, kat geçişi | Bölüm 6 ve 7, `buildFloorArt`, `clearWorld` |
| Oyuncuya ne söylendiği | `README.md`, `paintControls`, `updateGoal` |

## `index.html` ile çalışma

Dosya tek okumaya sığmaz ve satırları çok uzundur. Bütününü okumaya çalışma.

1. Bölüm başlıklarını AGENTS.md'deki `grep` komutuyla listele.
2. Aradığın adı `grep -n` ile bul, çıktıyı `cut -c1-200` ile kırp.
3. O satırın çevresini Read aracında `offset` ve `limit` ile oku. Görsel ve ses bölümlerinde 40-60 satırlık parçalar yeter, oyun mantığında 150-200 satır rahat okunur.
4. Bir fonksiyonu değiştirmeden önce onu çağıran bütün yerleri ara.

Düzenlerken:

- Edit aracında `old_string` olarak uzun satırın tamamını değil, içinde tek geçen kısa bir parçasını ver. Parça birden çok yerde geçiyorsa çevresinden biraz daha ekle.
- Çok yerde değişiklik gerekiyorsa küçük bir Python betiği kullan ve her parça için `assert s.count(eski) == 1` yaz. Yanlış yere yazılan değişiklik bu dosyada zor fark edilir.
- Dosyayı biçimlendirme aracından geçirme ve baştan yazma. Fark okunmaz olur.
- Gölgelendirici kodu JavaScript metni içindedir. `node --check` oradaki hatayı görmez, yalnız oyunu açınca konsolda çıkar.
- Bitince `git diff --stat` ile farkın beklediğin kadar olduğuna bak.

## Çalışma sırası

1. İsteği ve ilgili kodu oku. Hata düzeltiyorsan önce hatayı oyunda ya da kodda göster.
2. Küçük işi doğrudan yap. Yeni sistem, yeni dosya, kütüphane, derleme adımı ya da büyük yeniden düzenleme gerekiyorsa önce sor.
3. En küçük değişikliği yap. Yol üstünde gördüğün başka sorunları düzeltme, sonunda söyle.
4. AGENTS.md'deki test listesinden değişikliğe uyanları yap.
5. README, AGENTS.md ya da SANAT.md'de eskiyen satırı aynı PR'da düzelt.

## Tarayıcıda doğrulama

Tarayıcı aracın varsa kullan, yalnız kodu okuyarak "çalışıyor" deme.

- Yerel sunucuyu arka planda başlat, sayfayı aç, konsol hatalarını oku.
- Ekran görüntüsü al ve ona gerçekten bak: görsel hatalar konsola düşmez.
- Oyunu kancalı geçici kopyayla (AGENTS.md, "İç değerlere ulaşma") istediğin ana getir. Elle oraya kadar oynamak gerekmez.
- Buton ve tuş denerken gerçek girdi olayı gönder. Fonksiyonu konsoldan çağırmak, bağlantının bozuk olduğunu göstermez. Yürürken çalışmayan butonlar bir keresinde bu yüzden gözden kaçtı.
- jsDelivr'a çıkamayan bir ortamda Three.js'i `npm`'deki `three` paketinin aynı sürümünden, geçici kopyada yerel adresle ver (Dexie için `dexie` paketinin `dist/dexie.min.js` dosyası). Depodaki adresi değiştirme.
- Tarayıcı açamıyorsan bunu sonuçta açıkça yaz.

## Bitirirken

Sonuç mesajında ve PR metninde şunlar ayrı dursun:

- **Ne değişti:** oyuncunun göreceği şekilde, bir iki cümle.
- **Ne denendi:** hangi ekran boyutu, mod ve girdi.
- **Ne denenmedi:** gerçek telefon ve ses gibi, senin deneyemediklerin.
- **Ne fark edildi:** kapsam dışında kalan sorunlar.

PR'ı açınca dur. `main`'e birleştirmeyi yalnız açıkça istenirse yap, çünkü `main` yayındaki oyundur.
