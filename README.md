# Neon-Relais

**[Neon-Rebels 3D im Browser spielen](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.12)**

Ein Browserspiel über die Erkundung eines Raumschiffs und die Übernahme feindlicher Droiden.

## Spielen

Klonen oder das Repository als ZIP herunterladen und entpacken. Öffne anschließend [neon-relais.html](neon-relais.html) in einem Browser mit aktiviertem WebGL. Alle drei Spieldateien bleiben zusammen im selben Ordner. Das Spiel läuft lokal ohne Server und ohne externe Abhängigkeiten.

| Eingabe | Aktion |
| --- | --- |
| WASD oder Pfeile | Relativ zur Kamera bewegen |
| Leertaste | Feuern |
| E | Droiden in der Nähe übernehmen |
| F | Fahrstuhl benutzen |
| Maus ziehen, Mausrad | Kamera drehen, neigen und zoomen |
| Q / R | Kamera drehen |
| Esc | Pause |

Die Kameratasten funktionieren auch per Touch. Auf Geräten mit Touch-Eingabe erscheinen Tasten für Bewegung und Aktionen.

Im Platinenkampf hast du 15 Sekunden zur Seitenwahl mit ← und → oder den Schaltflächen. Vergleiche die Leitungen: Der Dreifachabzweig speist drei Felder mit einem Impuls. Die Punkteskala an deiner Seite füllt sich in der Orientierung und leert sich im Duell. Zünde die angeschlossenen Kontakte auf deiner grün markierten Seite. Blindkontakte sind gesperrt und an kurzen Leiterenden mit Abschlusskante erkennbar. Kleine Pfeile auf den Leitungen markieren Spulen. Die Marker am Rand zeigen den Schussvorrat. Ein Umkehrer speist die Gegenseite. Normale Impulse laufen nach 15 Sekunden aus. Nach dem Feuerfenster wartet das Spiel, bis alle endlichen Ladungen erloschen sind. Die weiterhin versorgten, unumkämpften Felder entscheiden. Bestätige das Ergebnis mit einer Taste oder mit „Weiter“.

Die Regeln und Designvorgaben stehen in [PROMPT.md](PROMPT.md).

## Spielversion

Erhöhe bei jeder Änderung am Spiel die sichtbare Versionsnummer um einen Schritt, zum Beispiel von `0.12` auf `0.13`. Verwende denselben Stand im Titel, in der kleinen Versionsanzeige, in den beiden `?v=`-Angaben der Spieldateien und im Spiellink dieses README. So kann der Browser die Dateien der jeweiligen Version laden.

## Referenzen

- [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) als Referenz für die Regeln des Platinenkampfs.
- [Paradroid auf dem C64](https://www.youtube.com/watch?v=BITDrFIxpP4&t=147s) als Vorbild für das Übernahmeduell.
- [Paradroid 90 auf dem Amiga](https://www.youtube.com/watch?v=PP_g4bQj6f0) als Vorbild für die räumliche Darstellung der Schiffsdecks.
