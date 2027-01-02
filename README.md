# Statki

Gra w statki na dwa albo trzy telefony, albo z jednym lub dwoma komputerami. Działa w przeglądarce, bez instalacji i bez kont.

## Jak wrzucić grę na GitHub Pages

1. Załóż na GitHubie nowe repozytorium, na przykład `statki`. Na darmowym planie musi być publiczne.
2. Rozpakuj paczkę ZIP. W repozytorium wybierz **Add file**, potem **Upload files** i przeciągnij wszystkie rozpakowane pliki. `index.html` ma leżeć w głównym folderze repozytorium. Zatwierdź przyciskiem **Commit changes**. Przy aktualizacji zrób to samo: nowe pliki zastąpią stare.
3. Wejdź w **Settings**, potem **Pages**. W **Source** wybierz **Deploy from a branch**, wskaż gałąź `main` i folder `/ (root)`, kliknij **Save**.
4. Po kilku minutach gra będzie pod adresem `https://TWOJA-NAZWA.github.io/statki/`.

Otwieranie `index.html` prosto z dysku wystarczy najwyżej do gry z komputerem. Do gry na telefony strona musi być w internecie.

## Jak zagrać na telefony

1. Na pierwszym telefonie wybierz **Załóż grę na telefony** i liczbę osób: dwie albo trzy.
2. Pozostałymi telefonami zeskanujcie kod QR albo otwórzcie stronę i wpiszcie czteroliterowy kod.
3. Gospodarz widzi listę graczy i naciska **Rozpocznij grę**. W grze na trzy osoby może zacząć też we dwoje, bez czekania na trzecią.
4. Strzela przycisk **Ognia!**. Trafienie daje kolejny strzał, pudło oddaje kolej.

**Dwie osoby:** gospodarz przed rozpoczęciem wybiera planszę. Na 10 na 10 każda osoba ma swoją planszę i sama ustawia statki. Na 10 na 20 plansza jest wspólna, a statki rozstawia gra, tak jak na trzy osoby.

**Widok:** cała gra mieści się na jednym ekranie, pionowo i poziomo. Dwa palce powiększają cały ekran jak lupa.

**Przypomnienie w grze na telefony:** kto w swojej kolejce przez 15 sekund nic nie robi, dostaje przypomnienie, że teraz jego ruch. Limitu czasu nie ma, nikt nie traci kolejki ani nie odpada za bezczynność.

**Bez internetu:** po jednym otwarciu z internetem przeglądarka zapisuje całą grę (plik `sw.js`) i gra z komputerem otwiera się też w trybie samolotowym. Gra na telefony potrzebuje internetu. Po wgraniu nowej paczki telefon z internetem sam pobiera nową wersję.

**Trzy osoby:** wspólna plansza ma 10 na 20, a gra losowo rozstawia wszystkie statki. Własne są niebieskie, a na czerwonym radarze w wersji Pro mają czerwoną obwódkę. Nikt nie wie, czyj jest zatopiony statek. W jednej kolejce można zatopić najwyżej dwa statki, potem strzela następna osoba. Wygrywa ostatnia flota na wodzie.

**Armata albo okręty:** na wspólnej planszy 10 na 20 przełącznik obok przycisku ognia chowa armatę pod pokład i strzela Twój okręt najbliższy celu. Do trzech pól, także po skosie, prowadzi ogień ciągły, a dalej leci rakieta. Jedno i drugie trwa tyle samo. Rywale nie widzą, który okręt strzelał.

Po partii każdy odpowiada, czy chce rewanż. Gdy z trzech osób jedna zrezygnuje, pozostałe grają dalej we dwoje.

Telefony mogą być w różnych krajach i sieciach. Gdy ktoś przejdzie do innej aplikacji, straci zasięg albo odświeży stronę, partia czeka i sama się wyrównuje po powrocie.

## Pełny ekran i skrót

Na Androidzie pierwszy naciśnięty przycisk włącza pełny ekran, bez paska adresu. Żeby z niego wyjść, przesuń palcem od góry ekranu i użyj przycisku albo gestu wstecz. Gra nie włączy go wtedy ponownie, dopóki nie otworzysz strony od nowa. iPhone nie pozwala na to stronom, ale gra otwarta ze skrótu też nie ma paska adresu. Skrót dodaje przycisk **Dodaj skrót na pulpicie** w menu. Skrót dodany od wersji 2701012103 otwiera grę od razu na pełnym ekranie.

## Dwie wersje i wibracje

Przycisk **Pro / Klasyczna** zmienia wygląd i dźwięki, także w trakcie gry. Wersja Pro przy pierwszym uruchomieniu pobiera około 3 MB nagrań.

W wersji Pro telefon wibruje, gdy przeciwnik trafia w Twoje statki. Działa to na Androidzie w Chrome, a na iPhonie nie. Możesz to sprawdzić na stronie `wibracje.html`, na przykład `https://TWOJA-NAZWA.github.io/statki/wibracje.html`.

## Jak telefony się łączą

Wszystkie telefony łączą się z tymi samymi publicznymi serwerami MQTT, a te przekazują ruchy. Gra używa kilku serwerów naraz i działa, dopóki telefony mają wspólny choć jeden. Dane są szyfrowane kluczem z kodu gry i znikają z serwerów po dobie bez ruchu.

- To darmowe serwery do testów, bez gwarancji działania. Listę można zmienić na początku pliku `net.js`, w `SERVERS`.
- Szyfrowanie chroni przed przypadkowym podglądem. Kto zna czteroliterowy kod, może dołączyć do gry.

## Pliki

| Plik | Co zawiera |
| --- | --- |
| `index.html` | wygląd i przebieg gry |
| `wersja.txt` | numer wersji, po nim telefony poznają, że trzeba pobrać nową stronę |
| `manifest.webmanifest`, `ikona-*.png` | skrót na pulpicie i jego ikona |
| `rules.js` | zasady i ruchy komputera |
| `net.js` | połączenie telefonów |
| `pro.js`, `desk.js` | radar, mapa i światło na pulpicie w wersji Pro |
| `smugi.js` | ogień ciągły z okrętów |
| `sound.js` | dźwięki wersji Klasycznej |
| `pro-sound.js`, `dzwieki.bin` | dźwięki wersji Pro i ich nagrania |
| `wibracje.html` | test wibracji |
| `mqtt.min.js`, `qrcode.js`, `font-*.woff2`, `waska-*.woff2`, `saira-*.woff2` | biblioteki i kroje pisma, licencje w `LICENCJE.txt` |
