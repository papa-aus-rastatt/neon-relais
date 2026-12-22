# Neon-Relais · Prompt für das 3D-Update

Entwickle den bestehenden Browserprototyp als eigenständiges Spiel weiter. Paradroid, Paradroid 90 und FreedroidClassic dienen als Referenzen. Verwende eigene Droiden, Grundrisse, Modelle und Grafiken.

## Startbildschirm

Zeige die 3D-Droiden im Hintergrund in Großaufnahme und lass sie am Menü vorbeiziehen. Berücksichtige die Browsereinstellung für reduzierte Bewegung. Das Hauptmenü enthält **Single Player**, **Multiplayer**, **Optionen**, **Hilfe** und **Ende**. Single Player führt zur Schiffsauswahl. Optionen bietet die Sprachwahl, Hilfe erklärt die Steuerung und das X oben rechts öffnet den Abschlussbildschirm. Der Multiplayer-Eintrag weist auf den späteren Spielmodus hin.

## Sprachen

Die Oberfläche ist auf Deutsch und Englisch spielbar. Die Sprachwahl steht unter **Hauptmenü → Optionen**. Der Browser speichert die Auswahl. Auch Bordcomputer, Kartenbeschriftungen, Meldungen, Droidenprofile und Platinenkampf verwenden die gewählte Sprache.

## Spielziel

Der Spieler beginnt als schwacher Servicedroide. Er erkundet das Raumschiff und schaltet feindliche Droiden aus oder übernimmt sie im Platinenkampf. Nach erfolgreicher Übernahme steuert er das neue Chassis mit dessen Tempo, Panzerung, Feuerkraft und Schussvorrat. Höhere Wirte brennen schneller aus und geben die Kontrolle dann an Funke (001) mit seiner gespeicherten Integrität zurück. Die Restzeit steht im HUD und läuft nur während des Einsatzes. Die Selbstzerstörung beim Ausbrennen ist ein visueller Effekt und beschädigt Funke nicht. Der Energiebalken unter dem Spielfeld zeigt die aktuelle Integrität. Durch Beschuss zerstörte Droiden explodieren und können nahe Droiden beschädigen. Tödlicher Beschuss des gesteuerten Droiden beendet den Einsatz. Ein Deck ist gesichert, sobald dort kein feindlicher Droide mehr aktiv ist. Der Spieler gewinnt, wenn alle Decks gesichert sind. Die Schiffsübersicht zeigt den Status jedes Decks.

Auf dem Deck fährt der Spieler mit WASD und schießt mit der Leertaste. E löst das nächstgelegene angezeigte Ereignis aus. Dazu gehören Bordcomputer, Fahrstuhl, Übernahme und das Durchsuchen von Schränken. Auf jedem Stockwerk gibt es einen Ladepunkt. Darauf regenerieren sich Integrität und Wirtsbatterie über 15 Sekunden. Akkupacks aus Schränken erhöhen die aktuelle und maximale Wirtszeit um jeweils zehn Sekunden. Die Reserve bleibt bei Wirtswechseln und beim Rückfall auf Funke erhalten. Ein Miner-Chassis kann per E eine Ladung legen, wenn kein näherer Kontakt verfügbar ist. Ein Helfer-Chassis kann per E an einem Wrack eine Reparatur starten.

## Raumschiff und Kamera

- Baue jedes Deck als begehbare Low-Poly-3D-Umgebung aus Polygonmodellen mit sichtbaren Facetten, flacher Schattierung und dezenter Beleuchtung. Verwende für die Spielwelt und ihre Objekte keine Vektorgrafiken.
- Jedes spielbare Schiff hat 16 begehbare Deckbereiche auf 8 bis 12 Stockwerken. Die USF Vigilant hat 10 Stockwerke. Nebeneinanderliegende Deckbereiche teilen sich die Fläche ihres Stockwerks und sind über Gänge zu Fuß verbunden. Der Schiffstyp bestimmt Raumaufteilung, Gangführung, Fahrstuhlverbindungen und Besatzung. Räume sind an ihrer Einrichtung erkennbar. Zweiteilige Türen gleiten beim Annähern auseinander und schließen danach. Der sichtbare Spalt bestimmt den Durchgang für Sichtlinien, Schüsse und Droiden.
- Der Einsatz startet immer in der leeren Einstiegsschleuse des Hangars. Bei jedem Einsatz werden alle Gegner neu verteilt. Zwei schwache Droiden der Baureihe 123 starten in nahegelegenen Räumen.
- Die Schiffe sind separat spielbar. Lokale Schächte verbinden benachbarte Decks, zusätzliche Linien erlauben schiffsspezifische Umstiege und Direktfahrten. Pro Deck halten ein bis drei Schächte. Ein Deckbereich zählt als gesichert, sobald dort kein feindlicher Droide mehr aktiv ist. Das Schiff ist erst gesichert, wenn alle 16 Bereiche geräumt sind. Das Seitenprofil zeigt versetzte Decks, separate Sektionen und markierte Schachthalte. Je aktiver Feinddroide erscheint ein Punkt seiner Klassengruppe. Grün steht für 1–3, Blau für 4–6 und Rot für 7–9. Jede Plattform gehört zu einem Schacht, über den nur dessen eingeschaltete Halte direkt erreichbar sind. Ein Klick auf einen Schacht im Bordcomputer schaltet den ganzen Fahrstuhl um. Bei einem ausgeschalteten Fahrstuhl sind alle Halte deaktiviert und der ganze Schacht ist grau. Beim Überfahren eines Stockwerks in der Liste zeigt die Karte den verfügbaren Fahrstuhlweg. Alle Decks sind bei Bedarf über Umsteigedecks erreichbar.
- Zeige jedes Schiff im Seitenschnitt mit eigener Rumpfform, typgerechtem sichtbarem Antrieb, blau gerasterten Deckbereichen und grünen Fahrstuhlschächten. Die Darstellung zeigt alle 16 Deckbereiche und die tatsächlichen Schachthalte. Die USF Vigilant hat zehn Stockwerke. In der Schiffsauswahl sind gesicherte Bereiche grau. Im Bordcomputer bestimmt der höchste aktive Droidenlevel die Farbe des gesamten Deckbereichs. Leere Bereiche sind blau, Klassen 1–2 cyan, 3–4 grün, 5–6 gelb, 7–8 orange und Klasse 9 rot. Das aktuelle Stockwerk ist hell umrandet.
- Der Bordcomputer im ersten Raum jedes Decks zeigt das Schiffsprofil mit Schachtverbindungen, den aktuellen Deckplan mit bewegten Droiden und Hinweisen beim Überfahren von Kartenmarkierungen, eine Droidenbibliothek und die Einsatzstatistik. Die Bibliothek zeigt auf dem aktuellen Deck vertretene Droidentypen einschließlich des eigenen Chassis. Ihre Profile zeigen eine der zehn Klassen und werden Buchstabe für Buchstabe eingeblendet. Gehe mit ← und → oder den Pfeilschaltflächen zum nächsten oder vorherigen Bild.
- Die animierte Hilfe erklärt die Spielsteuerung, Kamerasymbole und Platinenbauteile. Die Kamera folgt dem Droiden. Der Spieler kann sie frei drehen, neigen und zoomen. Die Einstellung bleibt beim Deckwechsel erhalten. Die Kamera ändert weder die Ausrichtung des Droiden noch die Sicht der Gegner.

## Droiden, Sicht und Angriff

Droiden haben ein Level von 1 bis 999. Ihr Modell bestimmt Waffenstärke, Schildstärke, Tempo, Wendigkeit und Intelligenz. Besonders schwere Waffen können ein schwächeres Chassis sofort ausschalten. Besonders starke Schilde reduzieren eingehenden Schaden um 90 Prozent. Schnellere Modelle wenden langsamer. Die Droidenbibliothek zeigt diese Werte und erklärt die Sonderfähigkeiten je Modell.

Alle Droiden feuern ausschließlich in Blickrichtung. Das gilt auch für das gesteuerte Chassis. Ein Gegner wechselt nur bei Sichtkontakt in den Angriffsmodus. Wände, Einbauten und geschlossene Türen blockieren den 90°-Sichtkegel. Der Kegel ist dezent transparent, beim Angriff rot. Nach Sichtverlust sucht der Gegner zunächst an der letzten bekannten Position. Höhere Level suchen länger. Ab Level 500 können Gegner einen beobachteten Deckwechsel über eingeschaltete Fahrstuhlhalte verfolgen.

Ein Modell kann Sonderfähigkeiten haben, ab Level 600 bis zu zwei und ab Level 900 bis zu drei. Hunter patrouillieren durch alle Räume. Tarner verschwinden im Stillstand und werden aus der Nähe, bei Bewegung, Feuer oder Treffern wieder sichtbar. Techniker können deaktivierte Halte einschalten und Ladestationen nutzen. Miner können insgesamt drei spielinterne Annäherungsladungen legen. Helfer können bei einem Wrack in 30 Sekunden einen Droiden reparieren. Beim Überfahren eines Droiden zeigt ein Tooltip seinen Namen und sein Level als Stärke.

## Platinenkampf

Der Spieler startet die Übernahme aus kurzer Distanz. Die Leitungen beider Seiten führen ohne Kreuzungen zu gemeinsamen Kontrollfeldern. Zeige die Platine frontal und mache Signalwege, Bauteile, Patronenvorräte und die Zugehörigkeit der Felder gut ablesbar. Zwei senkrechte Punkteskalen flankieren die Reihe der mittleren Kontrollfelder. Darüber treffen die Blitze zweier Teslaspulen aufeinander. Die Seite mit mehr besetzten Kontrollfeldern drückt den Funken zur Gegenseite und überlädt deren Spule zum Rundenende.

### Orientierung

Die Platine wird vor jedem Duell aus neu angeordneten kreuzungsfreien Anschlussblöcken aufgebaut. Die Startbelegung verteilt die zwölf Felder von oben nach unten abwechselnd auf beide Seiten, sechs je Seite. Welche Farbe oben beginnt, wird ausgelost. Jedes Feld ist ab der Orientierung farbig belegt. Eine Seite hat den Dreifachabzweig und eine zusätzliche Spule. Der Spieler hat bis zu 15 Sekunden zur Seitenwahl mit A/D, ←/→ oder den Schaltflächen. Links ist beim Öffnen vorausgewählt. Nach der Seitenwahl ersetzen Patronen die Seitenbeschriftungen. Die Farben bleiben fest mit der jeweiligen Platinenseite verbunden. Mit „Beginnen“ oder der Leertaste lässt sich die Orientierung überspringen. Die KI erhält die andere Seite. In der Orientierung füllen sich die Punkteskalen, im Duell leeren sie sich. Danach können beide Seiten nur noch auf das Erlöschen der endlichen Ladungen warten.

### Duell

Beide Seiten haben 20 Sekunden, um gleichzeitig Kontakte auszuwählen und Impulse abzufeuern. Der Spieler wählt mit W/S oder ↑/↓ einen angeschlossenen Kontakt und feuert mit der Leertaste. Klick und Touch feuern direkt. Jeder Schuss verbraucht eine Ladung. Zeige oben bei jedem Droiden eine Patrone pro verbleibendem Schuss. Der Vorrat steigt mit dem Level des eigenen Chassis beim Spieler beziehungsweise des Zieldroiden bei der KI.

- **Normaler Impuls:** Hält 15 Sekunden ab Abschuss. Danach erlöschen der Kontakt und das Signal auf der Leitung.
- **Drossel:** Halbiert die Dauer eines normalen Impulses auf 7,5 Sekunden. Der Dauerausgang einer aktivierten Spule bleibt bestehen.
- **Spule:** Ein kleiner Pfeil in Signalrichtung kennzeichnet sie auf der Leiterbahn. Ihre Einspeisung entlädt sich nach einem normalen 15-Sekunden-Impuls. Ihr Ausgang liefert nach der ersten Aktivierung ununterbrochen Strom bis zum Rundenende.
- **Teiler:** Ein Teiler verzweigt eine Leitung in zwei Ausgänge. Beim Dreifachabzweig führt einer der Ausgänge zu einem zweiten Zweifachteiler. Derselbe Impuls speist dadurch drei Felder.
- **Verbinder:** Zwei Leiterbahnen laufen sichtbar zusammen. Der gemeinsame Ausgang wird nur versorgt, solange beide Eingänge gleichzeitig Strom führen.
- **Blindkontakt:** Die Leiterbahn endet kurz nach dem Kontakt an einer sichtbaren Abschlusskante. Der Kontakt bleibt gesperrt und verbraucht keinen Impuls.
- **Umkehrer (Converter):** Ein zweifarbiges Zeichen markiert den Farbwechsel direkt auf der Leitung. Ein darüber gespeistes Feld zählt für die Gegenseite, solange es von keiner Leitung der anderen Signalfarbe versorgt wird.

Ein Rahmen markiert den gewählten Kontakt. Kontakte zeigen ihre Restladung auf beiden Seiten als Farbfüllung, die zur Platinenmitte zurückläuft. Mit „Flucht“ kann der Spieler das Duell ohne Wertung verlassen. Der Gegner setzt eine Sekunde lang aus. Die Kontakte und die Kontrollfelder haben keine sichtbaren Nummern. Ein Feld behält seine letzte eindeutige Seitenfarbe, wenn die Versorgung erlischt. Speisen beide Seiten dasselbe Feld, zeigt es beide Farben nebeneinander. Sobald nur noch eine Seite Strom liefert, übernimmt ihre Farbe das ganze Feld. Die KI versucht, vor Ende des Feuerfensters alle Patronen zu verwenden. Nach dem 20-Sekunden-Feuerfenster können beide Seiten keine weiteren Impulse abfeuern. Warte, bis alle normalen und gedrosselten Ladungen erloschen sind. Spulen bleiben aktiv und verhindern die Schlusswertung nicht. Erst dann entscheidet die Mehrheit der Felder mit eindeutiger Seitenfarbe. Zeige bei Sieg „Übernommen“ mit aufsteigenden und sanft wippenden Buchstaben, bei Niederlage oder Gleichstand „Abgewehrt“ mit fallenden und anschließend leicht schwebenden Buchstaben. Beide Schriftzüge haben eine gemeinsame weiße Außenkontur und einen animierten diagonalen Farbverlauf. Die Platine bleibt unter dem Ergebnis sichtbar. Aktive Spulenausgänge zeigen ihren Energiefluss bis zur Bestätigung per Tastendruck oder „Weiter“. Erst anschließend wird die Übernahme oder Niederlage auf dem Deck angewendet.

### Detailregeln aus dem Vergleich mit FreedroidClassic

- **Schussstaffel:** Beide Seiten erhalten drei Schüsse plus ihr eigenes Level geteilt durch 100 und abgerundet. Beispiele sind drei Schüsse bei Level 1, acht bei Level 500 und zwölf bei Level 999.
- **Konkurrierende Signale:** Ein von beiden Seiten gespeistes Feld ist sichtbar umkämpft und zählt für keine Seite. Sobald nur noch eine Seite Strom liefert, zählt es wieder für diese Seite.
- **Niederlage:** Der Spieler verliert sein Wirtschassis und fällt auf den Servicedroiden zurück. Nach der Bestätigung explodiert der gesteuerte Droide an seiner Position. Scheitert er als Servicedroide 001, erscheint nach der Explosion der animierte Schriftzug „Spielende“ direkt im Spielfeld. Der Zieldroide bleibt aktiv.

Die Wendigkeit richtet sich nach dem Modell. Während einer größeren Richtungsänderung drosseln Wachposten die Fahrt bis zum Stillstand. Sie feuern erst, wenn sie den Spieler sehen und weitgehend auf ihn ausgerichtet sind.
