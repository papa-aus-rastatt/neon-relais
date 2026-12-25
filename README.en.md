# Neon-Relais

**[Play Neon-Rebels v0.67.5 · English](https://papa-aus-rastatt.github.io/neon-relais/neon-relais.html?v=0.67.5&lang=en)**

[German documentation](README.md) · [Local test build](http://127.0.0.1:8766/neon-relais.html)

Explore 20 low-poly ships, with 5 to 22 deck areas across 4 to 12 floors. The Vigilant has ten floors. Every mission starts in an empty hangar airlock. Droids are redistributed on every run, with two weak model 123 droids in nearby rooms. There are two ways to secure a ship: destroy every hostile droid or capture it in a circuit duel, or find the five hidden circuit parts and take over the main computer.

The playfield fills the browser window. **Fullscreen** hides the browser as well.

## Circuit parts and main computer

Five computer boards are hidden in the ship's furniture: processor, memory bank, power supply, radio module and key chip. They move on every run, to different floors where possible.

1. Open the **Circuit board** page of a ship computer. It lists the deck areas that still hide a part and the location of the main computer.
2. Search cabinets, cargo, tables, consoles, machines and reactors there with **E**. Cabinets sometimes hold battery packs too.
3. Parts you find appear in the tray at the bottom of the playfield. You keep them when you change hosts.
4. Take all five to the main computer and press **E** to shut down every droid. It stands on the floor farthest from the start.

## Graphics

Decks appear as a dark industrial complex with neon light, shadows, wet reflecting floors, glow and haze. **Options > Graphics** switches to **Classic (faster)**, a simpler look for slower computers.

Press **F** in the game or use the options to show the **frame meter**. It lists frames per second, mean and longest frame time of the last 120 frames, script time and resolution. The white line in the graph marks 60 frames per second.

## Multiplayer

**Multiplayer** opens the round browser. Select a round with **W / S**, the arrow keys or a click and join with **Enter** or a double click. Open your own round with **New round**. Players start out as Player 1 to Player 4, and the host is Player 1. Click your player in the waiting room or at the top right of the game to enter a name of up to 16 characters. A flag shows the language of every round and player. The host sets round name, password, mode and ship and starts the mission. Players can also join a running round. Everyone needs the same game version.

- **Up to four players** each steer a droid in their own color and can be on different decks.
- **Co-op:** everyone against the ship's droids. Circuit parts count for all of you.
- **Versus:** everyone looks for their own five parts. Whoever takes over the main computer first wins. Weapons also hit other players.
- **Three lives:** after a loss you restart in the entry lock after three seconds and are protected there for three seconds. After the third loss you watch. **E** switches the player you are watching.
- **No freezing:** pause, ship computer and lift window do not stop the game. Both droids are protected during a circuit duel.

The game runs on the host's computer and the other players connect to it directly (WebRTC). If the host leaves, the round ends for everyone.

**Round list:** it uses the public test servers `broker.emqx.io` and `broker.hivemq.com`. Round name, ship, language and mode are readable by anyone there. Connection data is encrypted and the password is never transmitted. These free services come without an availability guarantee. The browser asks STUN servers by Google and Cloudflare for its own address. Players in a round can see each other's IP addresses. Some company and mobile networks do not allow direct connections.

## Controls

The title screen features a parade of full-size 3D droids. Choose **Single Player** to select a ship with **W / S**, **↑ / ↓** or a click and board it with **Enter**, **Options** to change the language, **Help** for animated examples of the controls, camera and circuit components, or the **X** in the top-right corner to open the quit screen. **Multiplayer** opens the list of game rounds.

Choose **English** or **Deutsch** from **Main menu → Options**. The browser remembers your choice. **Options → Controls** lets you change every key. The table lists the defaults.

| Input | Action |
| --- | --- |
| W / S | Move forward or backward |
| A / D | Strafe left or right. Droids on wheels or tracks steer their undercarriage while the turret keeps aiming at the pointer. |
| Mouse pointer | Aim. Turn speed depends on the chassis. |
| Space | Use the weapon in the aiming direction |
| E | Interact with the nearest available target. A takeover fires a short bolt ahead, about as long as your droid. It has to reach the enemy. |
| Drag and scroll | Rotate, tilt and zoom the camera |
| Q / R | Rotate the camera |
| Esc | Pause or resume |

Touch devices have movement, fire and interaction buttons. To play offline, download the repository and open [neon-relais.html](neon-relais.html) with the CSS and JavaScript files in the same folder. The browser needs WebGL.

## Ships and droids

Two-panel doors slide open as a droid approaches and close behind it. Shots and lines of sight can pass through the opening.

Each ship has its own deck layouts, crew and lift network. Some journeys require a transfer. The side cutaway shows the ship's hull and drive. Colored dots mark active enemies by class group.

- **Ship** colors each entire area according to its highest-level active droid. Empty areas are blue. Threat colors are cyan (classes 1–2), green (3–4), yellow (5–6), orange (7–8) and red (9). The current floor is outlined. Hover over a floor in the list to see the available lift route. Click a shaft to toggle the entire lift. An offline shaft and all its stops appear gray.
- **Deck** shows moving droids, lifts, terminals, charging pads, lockers and open or closed doors. Hover over a marker to identify it.
- **Robots** shows the rotating models on the current deck, including your own chassis. Use **← / →** to browse the models and drag to turn them. The scrollable table reveals class, drive, weapons and features letter by letter.

In the lift, click a floor on the map or in the list. With the keyboard, select it with **W / S** or **↑ / ↓** and travel with **Enter**, **E** or **Space**. The map animates the route. Your droid dissolves as it leaves and is put together again on the destination deck. The same goes for pursuers.

Enemies have a visible sight cone. Its range (4.5 to 12 m) and angle (45° to 150°) depend on their sensors. The cone is white and transparent until they notice something. While a droid is alarmed, it turns red and animated red dashes run around the edge. Droids with a lower number than your current chassis raise no alarm and do not attack you.

### Movement

- **Legs and hover fields** move in any direction.
- **Wheels and tracks** never move sideways. **W / S** drives and **A / D** steers the undercarriage, while the upper body aims at the pointer.
- **Inertia:** Heavy droids need a moment to speed up and slow down, and hovering droids drift through turns. Spark (001) responds instantly and turns fastest. The ship computer lists each model's time to full speed.
- **Wet floors:** Droids on legs or wheels slip and briefly lose control. Tracks keep their grip and hovering droids are unaffected.

### Weapons

| Type | Models |
| --- | --- |
| Unarmed | 001, 145, 415, 512, 734 |
| Wet trail | 123, for at most ten seconds per minute |
| Thrown serving tray | 207, then five seconds without a tray |
| Parcel bombs | 296, up to three at a time |
| Close combat | 302, 476, 612, 640, 742, 852, 910 |
| Lasers and cannons | 368, 614, 683, 729, 821, 999 |

Spark is a small floating ball that can only take over other droids. Enemies without a combat weapon raise the alarm and run. The courier drops parcel bombs while fleeing. They explode after five seconds, blinking faster and faster, or just under a second after an opponent of the courier gets too close. A red ring shows the blast radius shortly before. The blast hits everyone within 2.6 meters, including the courier. A shot sets it off from a distance.

Captured hosts burn out faster at higher levels. Level 500 lasts 160 seconds and Commando (999) lasts 80 seconds. When the timer runs out, you return to Spark (001) with its saved integrity. The host’s self-destruction cannot damage Spark. The outlined energy bar beneath the playfield shows whichever is lower: chassis integrity or remaining host charge. Droids destroyed by gunfire explode and can damage nearby droids. Losing your chassis to gunfire ends the mission. Each floor has a charging pad. Drive onto it and stay there to restore integrity and host time at a fixed rate. An empty battery takes 15 seconds to fill, and a half-full battery takes 7.5 seconds. Search cabinets with **E** to find battery packs. Each pack adds ten seconds of capacity and carries over when you switch hosts or return to Spark.

## Circuit duels

1. **Orient for up to 15 seconds.** The twelve nodes alternate between the two side colors, six each. Choose a side with **A / D**, **← / →**, or the side buttons. The left side is preselected. Droids are shown at the outer edges, with their names and levels alongside them. Cartridges replace the side labels when the firing window opens. The left and right colors stay fixed. Two Tesla coils show the score. The stronger arc pushes the sparks toward the losing coil and overloads it at the end of the round. Select **Begin** or press **Space** to skip the countdown.
2. **Fire for 20 seconds.** Choose a contact with **W / S** or **↑ / ↓**, then fire with **Space**. You can also click or tap a contact. The AI tries to spend all its shots before the firing window closes. Cartridge icons show how many shots each side has left. The colored fill shows each contact’s remaining charge. Standard charges last 15 seconds and attenuated ones last 7.5. Light pulses show the direction of energy flow. A coil input discharges normally while its output stays powered. Converters power the opposing side. **Escape** aborts the duel without scoring and gives you a one-second head start.
3. **Wait for scoring.** A node remembers its last uncontested side. The side with more nodes wins. A tie repels the takeover. The board remains visible and latched coils keep animating until you press a key or select **Continue**. After a failed takeover, the droid you were controlling briefly explodes. If it was 001, the animated **Game over** appears directly in the playfield.

The German [design specification](PROMPT.md) lists the detailed rules. [FreedroidClassic](https://github.com/ReinhardPrix/FreedroidClassic) is a reference for circuit duels.
