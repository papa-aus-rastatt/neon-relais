# Neon-Relais

**[Play Neon-Rebels v0.62.4 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.62.4&lang=en)**

[German documentation](README.md) · [Local test build](http://127.0.0.1:8766/neon-relais.html)

Explore 19 low-poly ships, each with 16 deck areas across 8 to 12 floors. The Vigilant has ten floors. Every mission starts in an empty hangar airlock. Droids are redistributed on every run, with two weak model 123 droids in nearby rooms. Secure every section by destroying hostile droids or capturing them in circuit duels.

## Controls

The title screen features a parade of full-size 3D droids. Choose **Single Player** to select a ship, **Options** to change the language, **Help** to review the controls, or the **X** in the top-right corner to open the quit screen. The **Multiplayer** menu entry is reserved for a future release.

Choose **English** or **Deutsch** from **Main menu → Options**. The browser remembers your choice.

| Input | Action |
| --- | --- |
| WASD | Move relative to the camera |
| Space | Fire in the direction you are facing |
| E | Interact with the nearest available target |
| Drag and scroll | Rotate, tilt and zoom the camera |
| Q / R | Rotate the camera |
| Esc | Pause |

Touch devices have movement, fire and interaction buttons. To play offline, download the repository and open [neon-relais.html](neon-relais.html) with the CSS and JavaScript files in the same folder. The browser needs WebGL.

## Ships and droids

Two-panel doors slide open as a droid approaches and close behind it. Shots and lines of sight can pass through the opening.

Each ship has its own deck layouts, crew and lift network. Adjacent deck areas share a floor and connect through corridors. Lifts serve different sets of floors, so some journeys require a transfer. The ship computer shows deck plans, lift stops, mission statistics and the droid library. Each ship has a side cutaway with its own hull silhouette and a visible drive suited to its role. Blue grids mark deck areas and green lines mark lift shafts. Crossbars mark lift stops. Cleared areas turn gray, and a bright outline marks your current area. Green dots are active enemies in classes 1–3, blue 4–6, and red 7–9. Use **← / →** in the library to browse rotating droid models and their profiles.

Captured hosts burn out faster at higher levels. Level 500 lasts 80 seconds and Commando (999) lasts 40 seconds. When the timer runs out, you return to Spark (001) with its saved integrity. The host’s self-destruction cannot damage Spark. Fatal enemy fire ends the mission. Each floor has a charging pad. Drive onto it and stay there to restore integrity and host time over 15 seconds. Search cabinets with **E** to find battery packs. Each pack adds ten seconds of capacity and carries over when you switch hosts or return to Spark.

## Circuit duels

1. **Orient for up to 15 seconds.** The twelve nodes alternate between the two side colors, six each. Choose a side with **A / D**, **← / →**, or the side buttons. The selection outline and player assignments appear after you choose a side or the duel starts. The left and right colors stay fixed. Two Tesla coils show the score. The stronger arc pushes the sparks toward the losing side. Select **Begin** or press **Space** to skip the countdown.
2. **Fire for 20 seconds.** Choose a contact with **W / S** or **↑ / ↓**, then fire with **Space**. You can also click or tap a contact. Cartridge icons show how many shots each side has left. The colored fill shows each contact’s remaining charge. Standard charges last 15 seconds and attenuated ones last 7.5. Light pulses show the direction of energy flow. A coil input discharges normally while its output stays powered. Converters power the opposing side. **Escape** aborts the duel without scoring and gives you a one-second head start.
3. **Wait for scoring.** A node remembers its last uncontested side. The side with more nodes wins. A tie repels the takeover. The board remains visible and latched coils keep animating until you press a key or select **Continue**. After a failed takeover, the droid you were controlling briefly explodes. If it was 001, the animated **Game over** appears directly in the playfield.

The German [design specification](PROMPT.md) lists the detailed rules. [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) is a reference for circuit duels.
