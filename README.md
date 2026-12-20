# Neon-Relais

**[Neon-Rebels Vers. 0.21 im Browser spielen](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.21)**

[Lokale Testversion öffnen](http://127.0.0.1:8766/neon-relais.html)

Erkunde zwei Raumschiffe in Low-Poly-3D und sichere ihre Decks. Du kannst feindliche Droiden ausschalten oder im Platinenkampf übernehmen.

## Spielen

Klonen oder das Repository als ZIP herunterladen und entpacken. Öffne anschließend [neon-relais.html](neon-relais.html) in einem Browser mit aktiviertem WebGL. Die HTML-, CSS- und JavaScript-Dateien bleiben zusammen im selben Ordner. Das Spiel läuft lokal ohne Server und ohne externe Abhängigkeiten.

| Eingabe | Aktion |
| --- | --- |
| WASD | Relativ zur Kamera fahren |
| Leertaste | Feuern |
| E | Nächstes Ereignis auslösen (Bordcomputer, Fahrstuhl, Übernahme oder Aufladen) |
| Maus ziehen, Mausrad | Kamera drehen, neigen und zoomen |
| Q / R | Kamera drehen |
| Esc | Pause |

Auf Touch-Geräten erscheinen Tasten für Bewegung, Feuer und Ereignisse. Eine Anzeige im Spielfeld nennt das Ereignis, das **E** gerade auslöst.

## Raumschiffe und Bordcomputer

| Schiff | Decks | Fahrstuhlschächte |
| --- | ---: | ---: |
| USF Vigilant | 5 | 3 |
| USF Meridian | 4 | 2 |

Die grauen Kästen im Seitenprofil sind Decks, die Querstriche auf den Röhren markieren Haltestellen. Am Fahrstuhl kannst du ausschließlich eingeschaltete Halte dieses Schachts wählen. Für manche Ziele musst du umsteigen. Unter **Haltestellen** kannst du am Bordcomputer die Halte des aktuellen Decks einzeln ein- und ausschalten.

Die goldfarbene Konsole zeigt das Schiffsprofil, den Deckplan, die Droidenbibliothek und die Einsatzstatistik. Mit **← / →** blätterst du durch die Bilder, Werte und Fähigkeiten der Droidentypen, die auf dem aktuellen Deck noch aktiv sind. Auf dem Startdeck jedes Schiffs stellt eine Ladestation die Integrität deines Chassis wieder her.

## Droiden und Sonderfähigkeiten

Die Gegner haben einen sichtbaren 90°-Sichtkegel, der sich beim Angriff rot färbt. Fahre mit der Maus über einen Droiden, um Namen und Stärke zu sehen. Nach Sichtverlust suchen Droiden je nach Level unterschiedlich lange an der letzten bekannten Position. Ab Level 500 können sie einem beobachteten Deckwechsel über eingeschaltete Fahrstuhlhalte folgen.

Besonders starke Waffen können ein schwächeres Chassis mit einem Treffer ausschalten. Der Bastion-Schild reduziert eingehenden Schaden um 90 Prozent. Besonders schnelle Chassis wenden langsamer.

- **Hunter** patrouillieren durch alle Räume des Decks.
- **Tarner** verbergen sich im Stillstand und werden aus der Nähe, bei Bewegung, Feuer oder Treffern wieder sichtbar.
- **Techniker** können ausgeschaltete Halte wieder einschalten und Ladestationen nutzen.
- **Miner** können pro Droide bis zu drei spielinterne Annäherungsladungen legen.
- **Helfer** können einen Droiden an einem Wrack in 30 Sekunden wieder instand setzen.

Ab Level 600 sind bis zu zwei Fähigkeiten möglich, ab Level 900 bis zu drei. Mit einem Miner-Chassis kannst du per **E** eine Ladung legen, wenn kein näherer Kontakt verfügbar ist. Mit einem Helfer-Chassis startest du per **E** die Reparatur an einem Wrack.

## Platinenkampf

1. **Orientierung, 15 Sekunden.** Die kreuzungsfreie Platine wird für jedes Duell neu zusammengestellt. Wähle mit **← / →** oder den Schaltflächen eine Seite. Die Seite mit dem Dreifachabzweig hat auch eine zusätzliche Spule.
2. **Feuerfenster, 20 Sekunden.** Wähle mit **↑ / ↓** einen angeschlossenen Kontakt und feuere mit der **Leertaste**. Klick und Touch feuern direkt. Normale Impulse halten 15 Sekunden, gedrosselte 7,5 Sekunden. Aktivierte Spulen liefern bis zur Auswertung Strom. Umkehrer speisen die Gegenseite.
3. **Entladung und Wertung.** Wenn beide Seiten dasselbe Feld speisen, leuchtet es zweifarbig. Ein Feld behält seine letzte eindeutige Seitenfarbe, wenn die Versorgung erlischt. Gewertet wird nach Ablauf aller endlichen Ladungen. Du gewinnst nur mit mehr Feldern als die KI. Bestätige „Übernommen“ oder „Abgewehrt“ per Taste oder über **Weiter**.

Die Regeln und Designvorgaben stehen in [PROMPT.md](PROMPT.md).

## Spielversion

Erhöhe bei jeder Änderung am Spiel die sichtbare Versionsnummer um einen Schritt, zum Beispiel von `0.12` auf `0.13`. Verwende denselben Stand im Titel, in der kleinen Versionsanzeige, in den `?v=`-Angaben aller Spieldateien. Der lokale Testlink bleibt fest. Aktualisiere den öffentlichen Spiellink beim Veröffentlichen. So kann der Browser die Dateien der jeweiligen Version laden.

## Referenzen

- [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) als Referenz für die Regeln des Platinenkampfs.
- [Paradroid auf dem C64](https://www.youtube.com/watch?v=BITDrFIxpP4&t=147s) als Vorbild für das Übernahmeduell.
- [Paradroid 90 auf dem Amiga](https://www.youtube.com/watch?v=PP_g4bQj6f0) als Vorbild für die räumliche Darstellung der Schiffsdecks.
