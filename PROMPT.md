# Neon-Relais · Prompt für das 3D-Update

Entwickle den bestehenden Browserprototyp als eigenständiges Spiel weiter. Paradroid, Paradroid 90 und FreedroidClassic dienen als Referenzen. Verwende eigene Droiden, Grundrisse, Modelle und Grafiken.

## Spielziel

Der Spieler beginnt als schwacher Servicedroide. Er erkundet das Raumschiff und schaltet feindliche Droiden aus oder übernimmt sie im Platinenkampf. Nach erfolgreicher Übernahme steuert er das neue Chassis mit dessen Tempo, Panzerung, Feuerkraft und Schussvorrat. Ein Deck ist gesichert, sobald dort kein feindlicher Droide mehr aktiv ist. Der Spieler gewinnt, wenn alle Decks gesichert sind. Die Schiffsübersicht zeigt den Status jedes Decks.

## Raumschiff und Kamera

- Baue jedes Deck als begehbare Low-Poly-3D-Umgebung aus Polygonmodellen mit sichtbaren Facetten, flacher Schattierung und dezenter Beleuchtung. Verwende für die Spielwelt und ihre Objekte keine Vektorgrafiken.
- Jedes Deck hat eigene Räume, Verbindungsgänge und Türen. Räume sind an ihrer Einrichtung erkennbar.
- Jeder betretbare Raum hat mindestens einen Fahrstuhl. Die Fahrstuhlübersicht zeigt das aktuelle Deck und die erreichbaren Decks.
- Die Kamera folgt dem Droiden. Der Spieler kann sie frei drehen, neigen und zoomen. Die Einstellung bleibt beim Deckwechsel erhalten. Die Kamera ändert weder die Ausrichtung des Droiden noch die Sicht der Gegner.

## Droiden, Sicht und Angriff

Droiden haben ein ganzzahliges Level von 1 bis 999. Gegner drehen sich mit begrenzter Geschwindigkeit. Eine Kehrtwende braucht sichtbar Zeit. Drehgeschwindigkeit sowie Fahren und Feuern während der Drehung können vom Level abhängen.

Ein Gegner wechselt nur in den Angriffsmodus, wenn sich der Spieler in seinem Sichtfeld befindet und eine freie Sichtlinie besteht. Wände und geschlossene Türen blockieren die Sicht. Bei verlorenem Sichtkontakt endet der Angriffsmodus. Der Spieler kann auch einen Level-999-Droiden von hinten überraschen.

## Platinenkampf

Der Spieler startet die Übernahme aus kurzer Distanz. Er ist immer links, die KI immer rechts. Die Leitungen beider Seiten führen ohne Kreuzungen zu gemeinsamen Kontrollfeldern. Zeige die Platine frontal und mache aktive Signalwege, Bauteile, Schussmarker und die Zugehörigkeit der Felder gut ablesbar.

### Orientierung

Die Platine ist vor Beginn vollständig sichtbar. Der Spieler kann die Leitungen studieren. Es fließt kein Strom und die KI wartet. Der Countdown beträgt 15 Sekunden minus Gegnerlevel geteilt durch 100. Bei Level 1 sind das 14,99 Sekunden, bei Level 999 sind es 5,01 Sekunden. Danach startet das Duell automatisch.

### Duell

Beide Seiten haben 20 Sekunden, um gleichzeitig Kontakte auszuwählen und Impulse abzufeuern. Der Spieler wählt mit ↑ und ↓ einen angeschlossenen Kontakt und feuert mit der Leertaste. Klick und Touch feuern direkt. Jeder Schuss verbraucht eine Ladung. Zeige die verbleibenden Ladungen als einzelne Schussmarker an den Außenrändern. Der Vorrat steigt mit dem Level des eigenen Chassis beim Spieler beziehungsweise des Zieldroiden bei der KI.

- **Normaler Impuls:** Hält 15 Sekunden ab Abschuss. Danach erlöschen der Kontakt und das Signal auf der Leitung.
- **Drossel:** Halbiert die Dauer eines normalen Impulses auf 7,5 Sekunden. Der Dauerausgang einer aktivierten Spule bleibt bestehen.
- **Spule:** Ein kleiner Pfeil in Signalrichtung kennzeichnet sie auf der Leiterbahn. Sie liefert nach der ersten Aktivierung ununterbrochen Strom bis zum Rundenende, auch wenn ihre Einspeisung wegfällt.
- **Teiler:** Ein Teiler verzweigt eine Leitung in zwei Ausgänge. Beim Dreifachabzweig führt einer der Ausgänge zu einem zweiten Zweifachteiler. Derselbe Impuls speist dadurch drei Felder.
- **Verbinder:** Zwei Leiterbahnen laufen sichtbar zusammen. Der gemeinsame Ausgang wird nur versorgt, solange beide Eingänge gleichzeitig Strom führen.
- **Blindkontakt:** Die Leiterbahn endet kurz nach dem Kontakt an einer sichtbaren Abschlusskante. Der Kontakt bleibt gesperrt und verbraucht keinen Impuls.
- **Umkehrer (Converter):** Ein zweifarbiges Zeichen markiert den Farbwechsel direkt auf der Leitung. Ein darüber gespeistes Feld zählt für die Gegenseite, solange es von keiner Leitung der anderen Signalfarbe versorgt wird.

Aktive Kontakte und versorgte Kontrollfelder leuchten in der zugehörigen Signalfarbe. Die Kontrollfelder in der Mitte haben keine sichtbaren Nummern. Ein Feld behält seine letzte eindeutige Seitenfarbe, wenn die Versorgung erlischt. Aktuell umkämpfte Felder sind mit × markiert. Nach dem 20-Sekunden-Feuerfenster können beide Seiten keine weiteren Impulse abfeuern. Warte, bis alle normalen und gedrosselten Ladungen erloschen sind. Spulen bleiben aktiv und verhindern die Schlusswertung nicht. Erst dann entscheidet die Mehrheit der Felder mit eindeutiger Seitenfarbe. Zeige „Übernommen“ bei einem Sieg und „Abgewehrt“ bei einer Niederlage oder einem Gleichstand. Die Ergebnisplatine bleibt bis zur Bestätigung per Tastendruck oder „Weiter“ geöffnet. Erst anschließend wird die Übernahme oder Niederlage auf dem Deck angewendet.

### Detailregeln aus dem Vergleich mit FreedroidClassic

- **Schussstaffel:** Beide Seiten erhalten drei Schüsse plus ihr eigenes Level geteilt durch 100 und abgerundet. Beispiele sind drei Schüsse bei Level 1, acht bei Level 500 und zwölf bei Level 999.
- **Konkurrierende Signale:** Ein von beiden Seiten gespeistes Feld ist sichtbar umkämpft und zählt für keine Seite. Sobald nur noch eine Seite Strom liefert, zählt es wieder für diese Seite.
- **Niederlage:** Der Spieler verliert sein Wirtschassis und fällt auf den Servicedroiden zurück. Scheitert er bereits als Servicedroide, endet der Einsatz. Der Zieldroide bleibt aktiv.

Wachposten höherer Level drehen schneller. Während einer größeren Richtungsänderung drosseln sie die Fahrt bis zum Stillstand. Sie feuern erst, wenn sie den Spieler sehen und weitgehend auf ihn ausgerichtet sind.
