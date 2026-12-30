# Statki

Gra w statki na dwa telefony albo z komputerem. Działa w przeglądarce, bez instalacji i bez kont.

## Jak wrzucić grę na GitHub Pages

1. Załóż na GitHubie nowe repozytorium, na przykład `statki`. Na darmowym planie musi być publiczne.
2. Rozpakuj paczkę ZIP. W repozytorium wybierz **Add file**, potem **Upload files** i przeciągnij wszystkie rozpakowane pliki. `index.html` ma leżeć w głównym folderze repozytorium. Zatwierdź przyciskiem **Commit changes**. Przy aktualizacji zrób to samo: nowe pliki zastąpią stare.
3. Wejdź w **Settings**, potem **Pages**. W **Source** wybierz **Deploy from a branch**, wskaż gałąź `main` i folder `/ (root)`, kliknij **Save**.
4. Po kilku minutach gra będzie pod adresem `https://TWOJA-NAZWA.github.io/statki/`.

Otwieranie `index.html` prosto z dysku wystarczy najwyżej do gry z komputerem. Do gry na dwa telefony strona musi być w internecie.

## Jak zagrać na dwa telefony

1. Na pierwszym telefonie wybierz **Załóż grę na dwa telefony**.
2. Drugim telefonem zeskanuj kod QR albo otwórz stronę i wpisz czteroliterowy kod.
3. Ustawcie statki i strzelajcie na zmianę. Trafienie daje kolejny strzał.

Telefony mogą być w różnych krajach i sieciach. Gdy ktoś przejdzie do innej aplikacji, straci zasięg albo odświeży stronę, partia czeka i sama się wyrównuje po powrocie.

## Dwie wersje i wibracje

Przycisk **Pro / Klasyczna** zmienia wygląd i dźwięki, także w trakcie gry. Wersja Pro przy pierwszym uruchomieniu pobiera około 3 MB nagrań.

W wersji Pro telefon wibruje, gdy przeciwnik strzela do Ciebie. Działa to na Androidzie w Chrome, a na iPhonie nie. Możesz to sprawdzić na stronie `wibracje.html`, na przykład `https://TWOJA-NAZWA.github.io/statki/wibracje.html`.

## Jak telefony się łączą

Oba telefony łączą się z tymi samymi publicznymi serwerami MQTT, a te przekazują ruchy. Gra używa kilku serwerów naraz i działa, dopóki oba telefony mają wspólny choć jeden. Dane są szyfrowane kluczem z kodu gry i znikają z serwerów po dobie bez ruchu.

- To darmowe serwery do testów, bez gwarancji działania. Listę można zmienić na początku pliku `net.js`, w `SERVERS`.
- Szyfrowanie chroni przed przypadkowym podglądem. Kto zna czteroliterowy kod, może dołączyć do gry.

## Pliki

| Plik | Co zawiera |
| --- | --- |
| `index.html` | wygląd i zasady gry |
| `net.js` | połączenie dwóch telefonów |
| `pro.js`, `desk.js` | radar, mapa i światło na pulpicie w wersji Pro |
| `sound.js` | dźwięki wersji Klasycznej |
| `pro-sound.js`, `dzwieki.bin` | dźwięki wersji Pro i ich nagrania |
| `wibracje.html` | test wibracji |
| `mqtt.min.js`, `qrcode.js`, `font-*.woff2`, `saira-*.woff2` | biblioteki i kroje pisma, licencje w `LICENCJE.txt` |
