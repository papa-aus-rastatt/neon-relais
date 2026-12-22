# Neon-Relais

**[Play Neon-Rebels v0.64.2 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.64.2&lang=en)**

[German documentation](README.md) · [Local test build](http://127.0.0.1:8766/neon-relais.html)

Explore 19 low-poly ships, each with 16 deck areas across 8 to 12 floors. The Vigilant has ten floors. Every mission starts in an empty hangar airlock. Droids are redistributed on every run, with two weak model 123 droids in nearby rooms. Secure every section by destroying hostile droids or capturing them in circuit duels.

## Controls

The title screen features a parade of full-size 3D droids. Choose **Single Player** to select a ship, **Options** to change the language, **Help** for animated examples of the controls, camera and circuit components, or the **X** in the top-right corner to open the quit screen. The **Multiplayer** menu entry is reserved for a future release.

Choose **English** or **Deutsch** from **Main menu → Options**. The browser remembers your choice.

| Input | Action |
| --- | --- |
| W / S | Move forward or backward |
| A / D | Strafe left or right |
| Mouse pointer | Aim. Turn speed depends on the chassis. |
| Space | Fire in the aiming direction |
| E | Interact with the nearest available target |
| Drag and scroll | Rotate, tilt and zoom the camera |
| Q / R | Rotate the camera |
| Esc | Pause or resume |

Touch devices have movement, fire and interaction buttons. To play offline, download the repository and open [neon-relais.html](neon-relais.html) with the CSS and JavaScript files in the same folder. The browser needs WebGL.

## Ships and droids

Two-panel doors slide open as a droid approaches and close behind it. Shots and lines of sight can pass through the opening.

Each ship has its own deck layouts, crew and lift network. Some journeys require a transfer. The side cutaway shows the ship's hull and drive. Colored dots mark active enemies by class group.

- **Ship** colors each entire area according to its highest-level active droid. Empty areas are blue. Threat colors are cyan (classes 1–2), green (3–4), yellow (5–6), orange (7–8) and red (9). The current floor is outlined. Hover over a floor in the list to see the available lift route. Click a shaft to toggle the entire lift. An offline shaft and all its stops appear gray.
- **Deck** shows moving droids, lifts, terminals, charging pads, lockers and open or closed doors. Hover over a marker to identify it.
- **Robots** shows the rotating models on the current deck, including your own chassis. Use **← / →** to browse the models. The scrollable table reveals class, drive, weapons and features letter by letter.

In the lift, select a reachable floor with **W / S** or **↑ / ↓**. The map animates the route. Press **Enter** to travel.

Captured hosts burn out faster at higher levels. Level 500 lasts 160 seconds and Commando (999) lasts 80 seconds. When the timer runs out, you return to Spark (001) with its saved integrity. The host’s self-destruction cannot damage Spark. The outlined energy bar beneath the playfield shows whichever is lower: chassis integrity or remaining host charge. Droids destroyed by gunfire explode and can damage nearby droids. Losing your chassis to gunfire ends the mission. Each floor has a charging pad. Drive onto it and stay there to restore integrity and host time at a fixed rate. An empty battery takes 15 seconds to fill, and a half-full battery takes 7.5 seconds. Search cabinets with **E** to find battery packs. Each pack adds ten seconds of capacity and carries over when you switch hosts or return to Spark.

## Circuit duels

1. **Orient for up to 15 seconds.** The twelve nodes alternate between the two side colors, six each. Choose a side with **A / D**, **← / →**, or the side buttons. The left side is preselected. Droids are shown at the outer edges, with their names and levels alongside them. Cartridges replace the side labels when the firing window opens. The left and right colors stay fixed. Two Tesla coils show the score. The stronger arc pushes the sparks toward the losing coil and overloads it at the end of the round. Select **Begin** or press **Space** to skip the countdown.
2. **Fire for 20 seconds.** Choose a contact with **W / S** or **↑ / ↓**, then fire with **Space**. You can also click or tap a contact. The AI tries to spend all its shots before the firing window closes. Cartridge icons show how many shots each side has left. The colored fill shows each contact’s remaining charge. Standard charges last 15 seconds and attenuated ones last 7.5. Light pulses show the direction of energy flow. A coil input discharges normally while its output stays powered. Converters power the opposing side. **Escape** aborts the duel without scoring and gives you a one-second head start.
3. **Wait for scoring.** A node remembers its last uncontested side. The side with more nodes wins. A tie repels the takeover. The board remains visible and latched coils keep animating until you press a key or select **Continue**. After a failed takeover, the droid you were controlling briefly explodes. If it was 001, the animated **Game over** appears directly in the playfield.

The German [design specification](PROMPT.md) lists the detailed rules. [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) is a reference for circuit duels.
