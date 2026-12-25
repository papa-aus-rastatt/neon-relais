# Neon-Relais

**[Neon-Rebels Vers. 0.67.9 spielen · Deutsch](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.67.9&lang=de) · [Play Neon-Rebels v0.67.9 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.67.9&lang=en)**

[Lokale Testversion öffnen](http://127.0.0.1:8766/neon-relais.html) · [English documentation](README.en.md)

Erkunde 20 Raumschiffe mit 5 bis 22 Deckbereichen in Low-Poly-3D. Es gibt zwei Wege, ein Schiff zu sichern:

- **Droiden:** Schalte alle feindlichen Droiden aus oder übernimm sie im Platinenkampf.
- **Hauptcomputer:** Finde die fünf versteckten Platinenteile und übernimm damit den Hauptcomputer. Er schaltet alle Droiden ab.

## Spielen

Hinter dem Startmenü ziehen die 3D-Droiden in Großaufnahme vorbei. **Single Player** öffnet die Schiffsauswahl. Dort wählst du mit **W / S**, **↑ / ↓** oder per Klick und betrittst das Schiff mit **Enter**. **Optionen** enthält Sprache, Grafik, Ansicht, Framemeter und Tastenbelegung, **Hilfe** zeigt Aufgabe, Kamera, Bewegung, Übernahme, Platinenbauteile und Fähigkeiten in eigenen Blöcken mit animierten Szenen und das **X** oben rechts öffnet den Abschlussbildschirm. **Multiplayer** öffnet den Rundenbrowser.

Wähle **Deutsch** oder **English** im **Hauptmenü → Optionen**. Der Browser speichert deine Auswahl. Unter **Optionen → Steuerung** kannst du alle Tasten neu belegen. Die Tabelle zeigt die Standardtasten.

Klonen oder das Repository als ZIP herunterladen und entpacken. Öffne anschließend [neon-relais.html](neon-relais.html) in einem Browser mit aktiviertem WebGL. Die HTML-, CSS- und JavaScript-Dateien bleiben zusammen im selben Ordner. Das Einzelspiel läuft lokal ohne Server und ohne externe Abhängigkeiten.

| Eingabe | Aktion |
| --- | --- |
| W / S | Vorwärts oder rückwärts fahren |
| A / D | Seitwärts bewegen. Droiden mit Rädern oder Ketten lenken damit ihr Fahrwerk, der Aufbau zielt weiter auf den Mauszeiger. |
| Mauszeiger | Zielen. Die Drehgeschwindigkeit hängt vom Chassis ab. |
| Leertaste | Waffe in Zielrichtung einsetzen |
| E | Nächstes Ereignis auslösen (Bordcomputer, Fahrstuhl, Übernahme oder Schrank durchsuchen). Die Übernahme zündet einen kurzen Blitz nach vorn, etwa so lang wie dein Droide. Er muss den Gegner erreichen. |
| Maus ziehen, Mausrad | Kamera drehen, neigen und zoomen |
| Q / R | Kamera drehen |
| 1 – 5 | Ansicht wechseln |
| F | Framemeter ein- oder ausblenden |
| Esc | Pause öffnen oder weiterspielen |

Auf Touch-Geräten erscheinen Tasten für Bewegung, Feuer und Ereignisse. Eine Anzeige im Spielfeld nennt das Ereignis, das **E** gerade auslöst.

Das Spielfeld füllt das Browserfenster. **Vollbild** blendet auch den Browser aus.

## Grafik

Die Decks erscheinen als dunkle Industrieanlage mit Neonlicht, Schatten, nassem spiegelndem Boden, Leuchtschein und Dunst. Kisten, Schränke, Maschinen und Droiden bestehen aus demselben dunklen, abgenutzten Metall. Alle Droiden außer Funke zeigen ihre Mechanik: Achsen, Kolben, Schläuche, Antennen, Lüftungsschlitze und Wartungsklappen. Ihre Nummer ist oben aufgemalt und von hinten lesbar. Die Augen der Gegner leuchten bernsteinfarben und beim Angriff rot. Ruckelt das Bild, senkt das Spiel im Neon-Stil die Auflösung selbst.

Unter **Optionen > Grafik** lässt sich auf **Klassisch (schneller)** umschalten. Diese einfachere Darstellung eignet sich für schwächere Rechner.

### Ansichten

| Taste | Ansicht |
| --- | --- |
| 1 | Nur Karte |
| 2 | Karte und kleines 3D-Fenster |
| 3 | Halb und halb |
| 4 | Großes 3D-Fenster und kleine Karte |
| 5 | Nur 3D-Sicht |

Die 3D-Sicht zeigt das Deck aus den Augen deines Droiden. In den Ansichten 1 bis 3 zielst du wie gewohnt auf der Karte. In 4 und 5 dreht die Maus den Droiden und die linke Maustaste feuert. Der erste Klick fängt die Maus, **Esc** gibt sie frei und öffnet die Pause. Der kleine Ring neben dem Fadenkreuz zeigt, wohin sich ein träger Droide noch dreht. Rote Pfeile weisen auf alarmierte Droiden außerhalb des Bildes. Das Spiel merkt sich die Ansicht, im Multiplayer wählt jeder seine eigene.

Das **Framemeter** schaltest du im Spiel mit **F** oder in den Optionen ein. Es zeigt Bilder pro Sekunde, mittlere und längste Bildzeit der letzten 120 Bilder, die Rechenzeit des Spielcodes und die Auflösung. Die weiße Linie im Diagramm steht für 60 Bilder pro Sekunde.

## Multiplayer

**Multiplayer** öffnet den Rundenbrowser. Dort wählst du eine Runde mit **W / S**, den Pfeiltasten oder per Klick und trittst mit **Enter** oder Doppelklick bei. Du eröffnest mit **Neue Runde** eine eigene. Die Spieler heißen zunächst Spieler 1 bis Spieler 4, der Gastgeber ist Spieler 1. Klicke im Warteraum oder oben rechts im Spiel auf deinen Spieler, um einen Namen mit bis zu 16 Zeichen einzugeben. Eine Flagge zeigt bei jeder Runde und jedem Spieler die eingestellte Sprache. Der Gastgeber legt Rundenname, Passwort, Spielart und Raumschiff fest und startet den Einsatz. Mitspieler können auch in eine laufende Runde einsteigen. Alle brauchen dieselbe Spielversion.

- **Bis zu vier Spieler** steuern je einen Droiden in eigener Farbe. Sie können sich auf verschiedenen Decks bewegen.
- **Gemeinsam:** Alle gegen die Schiffsdroiden. Gefundene Platinenteile zählen für alle.
- **Gegeneinander:** Jeder sucht seine eigenen fünf Teile. Wer zuerst den Hauptcomputer übernimmt, gewinnt. Waffen treffen auch Mitspieler.
- **Drei Leben:** Nach einem Ausfall startest du nach drei Sekunden mit einem neuen Droiden in der Einstiegsschleuse und bist dort drei Sekunden geschützt. Nach dem dritten Ausfall schaust du zu. **E** wechselt den beobachteten Spieler.
- **Kein Anhalten:** Pause, Bordcomputer und Fahrstuhlfenster stoppen das Spiel nicht. Während eines Platinenkampfs sind beide Droiden geschützt.

Das Spiel läuft auf dem Rechner des Gastgebers. Seine Mitspieler verbinden sich direkt mit ihm (WebRTC). Verlässt er die Runde, endet sie für alle.

**Vermittlung:** Die Rundenliste läuft über die öffentlichen Testserver `broker.emqx.io` und `broker.hivemq.com`. Rundenname, Schiff, Sprache und Spielart sind dort für jeden lesbar. Verbindungsdaten werden verschlüsselt, das Passwort wird nie übertragen. Für diese kostenlosen Dienste gibt es keine Verfügbarkeitszusage. Zum Ermitteln der eigenen Adresse fragt der Browser STUN-Server von Google und Cloudflare. Die Spieler einer Runde können gegenseitig ihre IP-Adressen sehen. Manche Firmen- und Mobilfunknetze lassen keine direkte Verbindung zu.

## Platinenteile und Hauptcomputer

In den Möbeln jedes Schiffs sind fünf Computerplatinen versteckt: Prozessor, Speicherbank, Netzteil, Funkmodul und Schlüsselchip. Sie werden bei jedem Einsatz neu verteilt, möglichst auf verschiedene Stockwerke.

1. Öffne im Bordcomputer die Seite **Platine**. Sie nennt die Deckbereiche, in denen noch ein Teil steckt, und den Standort des Hauptcomputers.
2. Durchsuche dort Schränke, Fracht, Tische, Konsolen, Maschinen und Reaktoren mit **E**. In Schränken liegen manchmal auch Akkupacks. Im Deckplan sind durchsuchte Möbel dunkler.
3. Gefundene Teile erscheinen in der Leiste unten im Spielfeld. Sie bleiben beim Wirtswechsel erhalten.
4. Bring alle fünf Teile zum Hauptcomputer und drücke **E**. Er steht auf dem Stockwerk, das am weitesten vom Start entfernt ist.

## Raumschiffe und Bordcomputer

Die zweiteiligen Schiebetüren öffnen beim Annähern und schließen sich hinter dem Droiden. Schüsse und Sichtlinien können durch den offenen Spalt.

Je nach Schiff gibt es 5 bis 22 Deckbereiche auf 4 bis 12 Stockwerken. Die Schiffsauswahl nennt die Größe. Die Vigilant hat 16 Bereiche auf zehn Stockwerken. Nebeneinanderliegende Bereiche teilen sich die Fläche ihres Stockwerks und sind über Gänge verbunden. Jeder Einsatz beginnt in einer leeren Einstiegsschleuse des Hangars. Die Droiden werden neu verteilt. Zwei schwache Droiden der Baureihe 123 starten in nahegelegenen Räumen.

Alle Schiffsübersichten zeigen den Rumpf im Seitenschnitt mit sichtbarem Antrieb. Farbpunkte markieren die aktiven Feinddroiden nach Klassengruppe in Grün (1–3), Blau (4–6) und Rot (7–9).

- **Schiff** zeigt die Deckbereiche und Fahrstuhlschächte. Der stärkste aktive Droide bestimmt die Farbe seines gesamten Bereichs. Blau kennzeichnet leere Bereiche. Aufsteigende Gefahrenstufen erscheinen in Cyan (1–2), Grün (3–4), Gelb (5–6), Orange (7–8) und Rot (9). Das aktuelle Stockwerk ist umrandet. Zeige mit der Maus auf ein Stockwerk in der Liste, um den verfügbaren Fahrstuhlweg zu sehen. Ein Klick auf einen Schacht schaltet den gesamten Fahrstuhl ein oder aus. Ein abgeschalteter Schacht mit allen Halten erscheint grau.
- **Deck** zeigt die sich bewegenden Droiden, Fahrstühle, Konsolen, Ladepunkte, Schränke sowie offene und geschlossene Türen. Fahre mit der Maus über eine Markierung, um sie zu identifizieren.
- **Platine** zeigt die gefundenen Platinenteile, die Signale der fehlenden und den Standort des Hauptcomputers.
- **Roboter** zeigt die rotierenden 3D-Modelle der Droiden auf dem Deck, einschließlich deines Chassis. Mit **← / →** wechselst du das Modell, durch Ziehen mit der Maus drehst du es. Die scrollbare Tabelle blendet Klasse, Antrieb, Bewaffnung und Eigenschaften Buchstabe für Buchstabe ein.

Im Fahrstuhl klickst du ein Stockwerk direkt auf der Karte oder in der Liste an. Mit der Tastatur wählst du es mit **W / S** oder **↑ / ↓** und fährst mit **Enter**, **E** oder der **Leertaste**. Die Karte animiert den Fahrweg. Bei der Fahrt löst sich dein Droide auf und setzt sich auf dem Zieldeck wieder zusammen. Das gilt auch für Verfolger.

## Droiden und Sonderfähigkeiten

Die Gegner haben einen sichtbaren Sichtkegel. Reichweite (4,5 bis 12 m) und Blickwinkel (45° bis 150°) hängen von ihrer Sensorik ab. Der Kegel ist weiß und durchsichtig, solange sie nichts bemerken. Im Alarm färbt er sich rot, und eine rote Umrandung läuft um ihn. Droiden mit einer niedrigeren Nummer als dein aktuelles Chassis lösen keinen Alarm aus und lassen dich in Ruhe, bis du sie angreifst. Wer getroffen wird, wehrt sich: Bewaffnete Droiden suchen den Schützen und feuern zurück, auch bei einem Treffer von hinten. Unbewaffnete fliehen und rufen Hilfe. Droiden mit niedrigerer Nummer beruhigen sich, wenn sie dich 20 Sekunden lang nicht gesehen haben und nicht getroffen wurden. Fahre mit der Maus über einen Droiden, um Namen und Stärke zu sehen. Nach Sichtverlust suchen Droiden je nach Level unterschiedlich lange an der letzten bekannten Position. Ab Level 500 können sie einem beobachteten Deckwechsel über eingeschaltete Fahrstuhlhalte folgen.

### Fortbewegung

- **Beine und Schwebefeld** erlauben Bewegungen in alle Richtungen.
- **Räder und Ketten** fahren nie seitwärts. **W / S** fährt, **A / D** lenkt das Fahrwerk. Der Aufbau zielt unabhängig davon auf den Mauszeiger.
- **Trägheit:** Schwere Droiden brauchen einen Moment zum Anfahren und Bremsen, schwebende gleiten in Kurven nach. Funke (001) reagiert sofort und dreht sich am schnellsten. Der Bordcomputer nennt die Anfahrzeit jedes Modells.
- **Nasser Boden:** Droiden mit Beinen oder Rädern rutschen aus und verlieren kurz die Kontrolle. Ketten halten, schwebende Droiden sind nicht betroffen.

### Bewaffnung

Die Bewaffnung passt zur Aufgabe des Droiden.

| Art | Droiden |
| --- | --- |
| Keine Waffe | Funke (001), Späher (145), Motte (415), Lotse (512), Kapsel (734) |
| Nasse Spur | Relais (123), höchstens zehn Sekunden pro Minute |
| Geworfenes Tablett | Puck (207), danach fünf Sekunden ohne Tablett |
| Bombenpakete | Kurier (296), bis zu drei gleichzeitig |
| Nahkampf | Greifer (302), Dreifuß (476), Lanze (612), Bastion (640), Koloss (742), Schatten (852), Werkarm (910) |
| Laser und Kanonen | Wächter (368), Kadett (614), Sentinal (683), Raupe (729), Orbit (821), Kommando (999) |

Funke ist eine kleine schwebende Kugel und kann andere Droiden nur übernehmen. Gegner ohne Kampfwaffe schlagen Alarm und fliehen, wenn ihre Nummer nicht niedriger ist als deine. Mit niedrigerer Nummer tun sie das erst, wenn du sie angreifst. Ein gelbes Ausrufezeichen kennzeichnet sie dabei. Der Kurier wirft seine Bombenpakete auf der Flucht ab. Sie explodieren nach fünf Sekunden und blinken dabei immer schneller. Kommt ihnen ein Gegner des Kuriers zu nahe, zünden sie schon nach knapp einer Sekunde. Kurz vorher zeigt ein roter Ring die Reichweite. Die Explosion trifft alle im Umkreis von 2,6 Metern, auch den Kurier selbst. Mit einem Schuss kannst du Pakete aus der Ferne sprengen.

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

| Bauteil | Zeichen | Wirkung |
| --- | --- | --- |
| Leitung | Gerade Linie | Leitet den Impuls direkt zum Feld |
| Drossel | Gelbe Zickzacklinie | Halbiert die Dauer des Impulses |
| Spule | Blaue Bögen | Ein Impuls genügt, danach bleibt das Feld bis zum Rundenende versorgt |
| Teiler | Grüner Ring | Ein Impuls versorgt zwei oder drei Felder |
| Verbinder | Violettes Tor | Das Feld leuchtet nur, solange beide Eingänge Strom haben |
| Umkehrer | Zwei rote Gegenpfeile | Das Feld erhält die Farbe der Gegenseite |
| Blindkontakt | Grauer Querstrich | Endet blind, hier lässt sich kein Impuls abgeben |

Unter Strom leuchten die Zeichen, sonst sind sie gedämpft. Hilfe und Platinenkampf verwenden dieselben Zeichen. Die Kontrollfelder sind rund, umkämpfte Felder zeigen beide Farben je zur Hälfte.

Die Porträts beider Droiden bewegen sich während des Duells, zucken bei jedem Schuss und reagieren auf das Ergebnis.

Die Regeln und Designvorgaben stehen in [PROMPT.md](PROMPT.md).

## Dateien

| Datei | Inhalt |
| --- | --- |
| `neon-relais.html`, `neon-relais.css` | Seite und Gestaltung |
| `neon-relais.js` | Maus, Tastatur und Hauptschleife |
| `neon-core.js` | Spielablauf: Decks, Bewegung, Feuer, Übernahme |
| `neon-dialogs.js` | Fenster, Schiffsschnitt, Titelmenü, Schiffswahl und Fahrstuhl |
| `neon-console.js` | Bordcomputer |
| `neon-duel.js`, `neon-duelview.js` | Platinenkampf: Regeln und Gegner, Fenster und Animation |
| `neon-portraits.js` | Droidengeometrie und Porträts |
| `neon-render.js` | Kamera und 3D-Darstellung der Decks |
| `neon-controls.js` | Tastenbelegung |
| `neon-droids.js` | Werte, Sensorik, Bewaffnung, Trägheit und Verhalten der Droiden |
| `neon-models.js` | 3D-Modelle und Fahrwerke der Droiden |
| `neon-tech.js` | Mechanik der Droiden: Gelenke, Kolben, Schläuche, Klappen, Nummern |
| `neon-parts.js` | Platinenteile, Möbelsuche und Hauptcomputer |
| `neon-ships.js` | Schiffe, Decks, Räume und Fahrstühle |
| `neon-hulls.js` | Silhouetten, Deckmaße und Farben der Schiffe |
| `neon-light.js` | Neon-Grafik: Licht mit Schatten, spiegelnder Boden, Leuchten, Dunst |
| `neon-views.js` | Die fünf Ansichten und die Steuerung in der 3D-Sicht |
| `neon-meter.js` | Framemeter |
| `neon-arena.js` | Mehrspieler-Simulation beim Gastgeber und Darstellung bei Mitspielern |
| `neon-net.js` | Rundenliste, Verschlüsselung und direkte Verbindungen |
| `neon-help.js` | Hilfe mit animierten 3D-Szenen |
| `neon-i18n.js` | Übersetzungen |

## Spielversion

Erhöhe bei jeder Änderung am Spiel die sichtbare Versionsnummer um einen Schritt, bei kleinen Änderungen in der dritten Stelle, zum Beispiel von `0.61.2` auf `0.61.3`. Nach `0.61.9` folgt `0.62.0`. Verwende denselben Stand im Titel, in der kleinen Versionsanzeige und in den `?v=`-Angaben aller Spieldateien. Der lokale Testlink bleibt fest. Aktualisiere den öffentlichen Spiellink beim Veröffentlichen. So kann der Browser die Dateien der jeweiligen Version laden.

## Referenzen

- [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) als Referenz für die Regeln des Platinenkampfs.
- [Paradroid auf dem C64](https://www.youtube.com/watch?v=BITDrFIxpP4&t=147s) als Vorbild für das Übernahmeduell.
- [Paradroid 90 auf dem Amiga](https://www.youtube.com/watch?v=PP_g4bQj6f0) als Vorbild für die räumliche Darstellung der Schiffsdecks.
