# Statki

Gra w statki na dwa telefony albo z komputerem. Działa w przeglądarce, bez instalacji i bez kont.

## Jak wrzucić grę na GitHub Pages

1. Załóż na GitHubie nowe repozytorium, na przykład `statki`. Na darmowym planie musi być publiczne.
2. Rozpakuj paczkę ZIP. W repozytorium wybierz **Add file**, potem **Upload files** i przeciągnij wszystkie rozpakowane pliki. `index.html` ma leżeć w głównym folderze repozytorium. Zatwierdź przyciskiem **Commit changes**.
3. Wejdź w **Settings**, potem **Pages**. W **Source** wybierz **Deploy from a branch**, wskaż gałąź `main` i folder `/ (root)`, kliknij **Save**.
4. Po kilku minutach gra będzie pod adresem `https://TWOJA-NAZWA.github.io/statki/`.

Otwieranie `index.html` prosto z dysku wystarczy najwyżej do gry z komputerem. Do gry na dwa telefony strona musi być w internecie.

## Jak zagrać na dwa telefony

1. Na pierwszym telefonie wybierz **Załóż grę na dwa telefony**.
2. Drugim telefonem zeskanuj kod QR albo otwórz stronę i wpisz czteroliterowy kod.
3. Ustawcie statki i strzelajcie na zmianę. Trafienie daje kolejny strzał.

Pierwszy telefon musi mieć otwartą grę, kiedy drugi dołącza. Gdy połączenie się zerwie albo ktoś odświeży stronę, gra łączy się ponownie, a partia zostaje.

## Jak telefony się łączą

Gra używa WebRTC przez bibliotekę PeerJS. Darmowy publiczny serwer PeerJS pomaga telefonom się odnaleźć, a ruchy idą potem bezpośrednio między nimi. Gdy sieć na to nie pozwala, dane przechodzą przez serwer pośredniczący PeerJS.

- Publiczny serwer PeerJS nie ma gwarancji działania. Własny można wpisać na początku pliku `net.js`, w `SERVER`.
- Niektóre sieci firmowe blokują takie połączenia. Wtedy spróbujcie w zwykłym Wi-Fi albo na danych komórkowych.

## Pliki

| Plik | Co zawiera |
| --- | --- |
| `index.html` | wygląd i zasady gry |
| `net.js` | połączenie dwóch telefonów |
| `sound.js` | efekty dźwiękowe |
| `peerjs.min.js`, `qrcode.js`, `font-*.woff2` | biblioteki i krój pisma, licencje w `LICENCJE.txt` |
