# Neon-Relais

**[Play Neon-Rebels v0.36 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.36&lang=en)**

[German documentation](README.md) · [Local test build](http://127.0.0.1:8766/neon-relais.html)

Explore 19 low-poly ships with 16 decks each. Secure every section by destroying hostile droids or capturing them in circuit duels.

## Controls

Choose **English** or **Deutsch** in the ship selection or pause menu. The browser remembers your choice. Switching languages while paused preserves your mission.

| Input | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Space | Fire |
| E | Interact with the nearest available target |
| Drag and scroll | Rotate, tilt and zoom the camera |
| Q / R | Rotate the camera |
| Esc | Pause |

Touch devices have movement, fire and interaction buttons. To play offline, download the repository and open [neon-relais.html](neon-relais.html) with the CSS and JavaScript files in the same folder. The browser needs WebGL.

## Ships and droids

Each ship has its own deck layouts, crew and lift network. Some decks have separate sections reached by different shafts. The ship computer shows deck plans, lift stops, mission statistics and the droid library. Green dots are active enemies in classes 1–3, blue 4–6, and red 7–9. Use **← / →** in the library to browse rotating droid models and their profiles.

Captured hosts burn out faster at higher levels. Level 500 lasts 80 seconds and Commando (999) lasts 40 seconds. When the timer runs out, you return to Spark (001) with its saved integrity. Charging restores integrity without extending host time.

## Circuit duels

1. **Orient for 15 seconds.** Choose a side with **← / →** or the side buttons.
2. **Fire for 20 seconds.** Choose a connected contact with **↑ / ↓** and fire with **Space**, or click or tap a contact. Standard charges last 15 seconds and attenuated ones last 7.5. Coils stay powered through scoring. Converters power the opposing side.
3. **Wait for scoring.** A node remembers its last uncontested side. The side with more nodes wins. A tie repels the takeover. Press a key or select **Continue** to return to the deck.

The German [design specification](PROMPT.md) lists the detailed rules. [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) is a reference for circuit duels.
