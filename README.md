# Neon-Relais

**[Neon-Rebels Vers. 0.64.2 spielen · Deutsch](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.64.2&lang=de) · [Play Neon-Rebels v0.64.2 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.64.2&lang=en)**

[Lokale Testversion öffnen](http://127.0.0.1:8766/neon-relais.html) · [English documentation](README.en.md)

Erkunde 19 Raumschiffe mit je 16 Deckbereichen in Low-Poly-3D. Du sicherst ein Schiff, indem du alle feindlichen Droiden ausschaltest oder im Platinenkampf übernimmst.

## Spielen

Hinter dem Startmenü ziehen die 3D-Droiden in Großaufnahme vorbei. **Single Player** öffnet die Schiffsauswahl. **Optionen** enthält die Sprachwahl, **Hilfe** zeigt animierte Beispiele für Steuerung, Kamera und Platinenbauteile und das **X** oben rechts öffnet den Abschlussbildschirm. Der Menüeintrag **Multiplayer** ist vorhanden. Der Spielmodus ist für eine spätere Version vorgesehen.

Wähle **Deutsch** oder **English** im **Hauptmenü → Optionen**. Der Browser speichert deine Auswahl.

Klonen oder das Repository als ZIP herunterladen und entpacken. Öffne anschließend [neon-relais.html](neon-relais.html) in einem Browser mit aktiviertem WebGL. Die HTML-, CSS- und JavaScript-Dateien bleiben zusammen im selben Ordner. Das Spiel läuft lokal ohne Server und ohne externe Abhängigkeiten.

| Eingabe | Aktion |
| --- | --- |
| W / S | Vorwärts oder rückwärts fahren |
| A / D | Seitwärts fahren |
| Mauszeiger | Zielen. Die Drehgeschwindigkeit hängt vom Chassis ab. |
| Leertaste | In Zielrichtung feuern |
| E | Nächstes Ereignis auslösen (Bordcomputer, Fahrstuhl, Übernahme oder Schrank durchsuchen) |
| Maus ziehen, Mausrad | Kamera drehen, neigen und zoomen |
| Q / R | Kamera drehen |
| Esc | Pause öffnen oder weiterspielen |

Auf Touch-Geräten erscheinen Tasten für Bewegung, Feuer und Ereignisse. Eine Anzeige im Spielfeld nennt das Ereignis, das **E** gerade auslöst.

## Raumschiffe und Bordcomputer

Die zweiteiligen Schiebetüren öffnen beim Annähern und schließen sich hinter dem Droiden. Schüsse und Sichtlinien können durch den offenen Spalt.

Jedes Schiff hat 16 Deckbereiche auf 8 bis 12 Stockwerken. Auf der Vigilant sind sie auf zehn Stockwerke verteilt. Nebeneinanderliegende Bereiche teilen sich die Fläche ihres Stockwerks und sind über Gänge verbunden. Jeder Einsatz beginnt in einer leeren Einstiegsschleuse des Hangars. Die Droiden werden neu verteilt. Zwei schwache Droiden der Baureihe 123 starten in nahegelegenen Räumen.

Alle Schiffsübersichten zeigen den Rumpf im Seitenschnitt mit sichtbarem Antrieb. Farbpunkte markieren die aktiven Feinddroiden nach Klassengruppe in Grün (1–3), Blau (4–6) und Rot (7–9).

- **Schiff** zeigt die Deckbereiche und Fahrstuhlschächte. Der stärkste aktive Droide bestimmt die Farbe seines gesamten Bereichs. Blau kennzeichnet leere Bereiche. Aufsteigende Gefahrenstufen erscheinen in Cyan (1–2), Grün (3–4), Gelb (5–6), Orange (7–8) und Rot (9). Das aktuelle Stockwerk ist umrandet. Zeige mit der Maus auf ein Stockwerk in der Liste, um den verfügbaren Fahrstuhlweg zu sehen. Ein Klick auf einen Schacht schaltet den gesamten Fahrstuhl ein oder aus. Ein abgeschalteter Schacht mit allen Halten erscheint grau.
- **Deck** zeigt die sich bewegenden Droiden, Fahrstühle, Konsolen, Ladepunkte, Schränke sowie offene und geschlossene Türen. Fahre mit der Maus über eine Markierung, um sie zu identifizieren.
- **Roboter** zeigt die rotierenden 3D-Modelle der Droiden auf dem Deck, einschließlich deines Chassis. Mit **← / →** wechselst du das Modell. Die scrollbare Tabelle blendet Klasse, Antrieb, Bewaffnung und Eigenschaften Buchstabe für Buchstabe ein.

Im Fahrstuhl wählst du mit **W / S** oder **↑ / ↓** einen erreichbaren Halt. Die Karte animiert den Fahrweg. Mit **Enter** fährst du zum Ziel.

## Droiden und Sonderfähigkeiten

Die Gegner haben einen sichtbaren 90°-Sichtkegel, der sich beim Angriff rot färbt. Fahre mit der Maus über einen Droiden, um Namen und Stärke zu sehen. Nach Sichtverlust suchen Droiden je nach Level unterschiedlich lange an der letzten bekannten Position. Ab Level 500 können sie einem beobachteten Deckwechsel über eingeschaltete Fahrstuhlhalte folgen.

Besonders starke Waffen können ein schwächeres Chassis mit einem Treffer ausschalten. Der Bastion-Schild reduziert eingehenden Schaden um 90 Prozent. Besonders schnelle Chassis wenden langsamer.

- **Hunter** patrouillieren durch alle Räume des Decks.
- **Tarner** verbergen sich im Stillstand und werden aus der Nähe, bei Bewegung, Feuer oder Treffern wieder sichtbar.
- **Techniker** können ausgeschaltete Fahrstühle wieder einschalten und Ladestationen nutzen.
- **Miner** können pro Droide bis zu drei spielinterne Annäherungsladungen legen.
- **Helfer** können einen Droiden an einem Wrack in 30 Sekunden wieder instand setzen.

Ab Level 600 sind bis zu zwei Fähigkeiten möglich, ab Level 900 bis zu drei. Mit einem Miner-Chassis kannst du per **E** eine Ladung legen, wenn kein näherer Kontakt verfügbar ist. Mit einem Helfer-Chassis startest du per **E** die Reparatur an einem Wrack.

## Wirtsverschleiß

Nach einer Übernahme zeigt das HUD die verbleibende Wirtszeit. Ein Modell der Stufe 500 hält 160 Sekunden, Kommando (999) hält 80 Sekunden. Die Zeit läuft während des Spiels. Beim Ausbrennen übernimmt Funke (001) mit seiner zuvor gespeicherten Integrität und nimmt durch die Selbstzerstörung des Wirts keinen Schaden. Der umrandete Energiebalken unter dem Spielfeld zeigt den niedrigeren Stand von Integrität und Wirtsladung. Tödlicher Beschuss lässt Droiden explodieren. Nahe Droiden können dabei Schaden nehmen. Wird dein Chassis durch Beschuss zerstört, endet der Einsatz. Fahre auf einen Ladepunkt und bleib dort stehen. Er füllt Integrität und Wirtsbatterie mit fester Rate auf. Von leer bis voll dauert es 15 Sekunden, ab halber Ladung 7,5 Sekunden. Mit **E** kannst du Schränke durchsuchen. Jeder gefundene Akkupack erhöht die maximale und aktuelle Wirtszeit um zehn Sekunden. Die Akkureserve bleibt beim Wirtswechsel und beim Rückfall auf Funke erhalten.

## Platinenkampf

1. **Orientierung, bis zu 15 Sekunden.** Die zwölf Kontrollfelder tragen abwechselnd die beiden Seitenfarben, sechs Felder je Seite. Wähle mit **A / D**, **← / →** oder den Schaltflächen eine Seite. Links ist beim Öffnen vorausgewählt. Die Roboter stehen außen, Name und Level jeweils direkt daneben. Mit Beginn des Feuerfensters ersetzen Patronen die Seitenbeschriftungen. Die Farben von linker und rechter Seite bleiben fest. Über der Platine zeigen zwei Teslaspulen den Stand. Die stärkere Seite drückt den Funken zur Gegenseite und überlädt ihre Spule zum Rundenende. **Beginnen** oder die **Leertaste** überspringt den Starttimer.
2. **Feuerfenster, 20 Sekunden.** Wähle mit **W / S** oder **↑ / ↓** einen Kontakt und feuere mit der **Leertaste**. Klick und Touch feuern direkt. Die KI versucht, alle Schüsse innerhalb des Feuerfensters abzugeben. Die verbleibenden Schüsse stehen auf beiden Seiten als Patronen. Die Farbfüllung zeigt die Restladung des Kontakts. Normale Impulse halten 15 Sekunden, gedrosselte 7,5 Sekunden. Leuchtimpulse zeigen den Energiefluss. Bei einer Spule entlädt sich der Eingangsimpuls, während der Ausgang weiter Strom liefert. Umkehrer speisen die Gegenseite. **Flucht** bricht das Duell ohne Wertung ab und gibt dir eine Sekunde Vorsprung vor dem Gegner.
3. **Entladung und Wertung.** Wenn beide Seiten dasselbe Feld speisen, leuchtet es zweifarbig. Ein Feld behält seine letzte eindeutige Seitenfarbe. Gewertet wird nach Ablauf aller endlichen Ladungen. Du gewinnst nur mit mehr Feldern als die KI. Die Platine bleibt unter „Übernommen“ oder „Abgewehrt“ sichtbar. Spulenausgänge bleiben bis zur Bestätigung per Taste oder über **Weiter** animiert. Bei „Abgewehrt“ explodiert dein gesteuerter Droide kurz. War es 001, erscheint „Spielende“ direkt im Spielfeld.

Die Regeln und Designvorgaben stehen in [PROMPT.md](PROMPT.md).

## Spielversion

Erhöhe bei jeder Änderung am Spiel die sichtbare Versionsnummer um einen Schritt, bei kleinen Änderungen in der dritten Stelle, zum Beispiel von `0.61.2` auf `0.61.3`. Nach `0.61.9` folgt `0.62.0`. Verwende denselben Stand im Titel, in der kleinen Versionsanzeige und in den `?v=`-Angaben aller Spieldateien. Der lokale Testlink bleibt fest. Aktualisiere den öffentlichen Spiellink beim Veröffentlichen. So kann der Browser die Dateien der jeweiligen Version laden.

## Referenzen

- [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) als Referenz für die Regeln des Platinenkampfs.
- [Paradroid auf dem C64](https://www.youtube.com/watch?v=BITDrFIxpP4&t=147s) als Vorbild für das Übernahmeduell.
- [Paradroid 90 auf dem Amiga](https://www.youtube.com/watch?v=PP_g4bQj6f0) als Vorbild für die räumliche Darstellung der Schiffsdecks.
