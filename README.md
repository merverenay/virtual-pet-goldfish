# Goldie's Tank: a virtual goldfish

SSUI P4 final project. A Tamagotchi-style pet game: a pixel-art goldfish named
Goldie lives in a tank, and you take care of her. It's built in TypeScript on
an HTML canvas, using my own UI frameworks from P2 (springs-and-struts layout)
and P3 (FSM-based interactors).

Goldie has four needs, shown as bars: **food**, **water** (cleanliness),
**happiness**, and **energy**. The first three slowly go down over time.
Energy goes down while she's awake and fills back up while she sleeps. Her
mood (happy, hungry, sad, sick, tired, or sleeping) changes her colors and how
she swims. Four buttons keep her healthy.

## Running it

Needs Node.js and Chrome. From the project folder:

```
npm install
npx tsc
node server.js
```

Then open **http://localhost:8080** in Chrome. (Press Ctrl+C in the terminal to
stop the server.)

Packages: TypeScript ^5.2.2 (tested with 5.9.3) and Express ^4.18.2 (tested
with 4.22.3), both installed by `npm install`.

## How to play

When the game starts, a box asks you to **name your fish**: type a name and
press Enter (an empty name means "Goldie"). The title shows the name.

| Button | What it does |
|---|---|
| **Feed** | Drops food that sinks; your fish swims over and eats it (+food). Food that reaches the sand is gone. |
| **Play** | Goldie zooms around doing flips for a few seconds (+happiness, but -energy). Not while sick, tired, or asleep. |
| **Clean** | Makes dirty water clear again (+water) |
| **Light** | Turns the tank light off and on. In the dark she sleeps: her energy fills back up, and her other needs drop slower. |

**Game over:** if any bar reaches 0, the game shows "Game over" and the reason.
After a few seconds the name screen comes back for a new fish.

Demo keys (after the name screen): **D** = 4x speed (to watch the moods change
quickly), **G** = show the buttons' FSM regions (P3 debug view).

| Mood | When | Looks like |
|---|---|---|
| sleeping | light is off | the tank goes dark, she rests near the bottom, "z"s float up |
| sick | water below 25 (better at 50) | greenish, in murky water |
| tired | energy below 25 (better at 50) | dim, swims slowly |
| hungry | food below 30 (better at 50) | the food bar is low |
| sad | happiness below 25 (better at 45) | pale and washed out |
| happy | otherwise | bright orange and gold |

## How it works

### The files I wrote for this project (`src/`)

| File | What it does |
|---|---|
| `main.ts` | Builds the page layout and the buttons, and runs the animation loop |
| `AppRoot.ts` | Lets my P2 and P3 frameworks share one canvas |
| `FishGame.ts` | The game rules: needs going down, button actions, where the fish swims, game over, and typing the name |
| `MoodMachine.ts` | The mood state machine |
| `Goldfish.ts` | The fish: moving toward a spot, and drawing its picture (mirrored, tinted for mood) |
| `TankView.ts` | Draws the tank: water, then the PNG pictures (sand, coral, rocks, plants), food, the fish, the game over message, and the name screen |
| `StatusBar.ts` | The blocky 10-block status bars |
| `ButtonFactory.ts` | Builds a button from P3 FSM states |
| `Settings.ts` | Sizes, colors, fonts, and small helpers (like loading an image) |

The other files in `src/` are my P2 and P3 frameworks, reused.

### The pixel art

All the art is small PNG images in `out/images/`:

| Image | Size (pixels) | What it is |
|---|---|---|
| `fish_1.png`, `fish_2.png` | 31 x 18 | Goldie, with the tail in two positions |
| `plant_tall_1/2.png`, `plant_short_1/2.png` | 8 wide | Plants, each leaning two ways |
| `sand.png` | 122 x 10 | The sand along the bottom |
| `rocks.png` | 19 x 5 | Two rocks |
| `coral.png` | 14 x 10 | The pink coral |
| `z.png` | 3 x 5 | The sleepy "z" |
| `btn_<name>_up/hover/down.png` | 168 x 60 | Each button's look in its three FSM states |

The tank art is drawn 6x bigger with `ctx.drawImage()`, with
`ctx.imageSmoothingEnabled = false` so the pixels stay sharp instead of
blurry.

* **Animation:** Goldie's tail and the plants switch between their two pictures.
* **Swimming left:** Goldie's picture is mirrored (`ctx.scale(-1, 1)`).
* **Moods:** the same picture is tinted with a color filter (`ctx.filter`):
  paler when sad, greenish when sick.

Only the water (its color changes as it gets dirty), the white tank frame, and
the food flakes are drawn as plain shapes in code.

To change the art, open a PNG in a pixel editor like Piskel
(piskelapp.com), edit it, and export it with the same name and size.

### 1. The animation loop (`main.ts`)

About 60 times a second, `frame()` runs:
1. `game.update(dt)` moves time forward by `dt` seconds. Needs go down,
   food sinks, and the fish swims a little.
2. The game's numbers are copied into the status bars.
3. The P2 layout runs, and each button is moved onto its spot.
4. The screen is redrawn once.

Multiplying every movement by `dt` (the seconds since the last frame) keeps
speeds the same on fast and slow computers.

### 2. The mood state machine (`MoodMachine.ts`)

Each mood is a state with a list of transitions ("if food < 30, go to
hungry"). The first transition whose test is true wins, the same rule as my
P3 FSM. The numbers for entering and leaving a mood are different (hungry
below 30, back to happy at 50). That's why it needs to be a state machine:
the mood depends on the needs *and* on the current mood, so it doesn't
flicker back and forth when a need is right at the line.

### 3. The buttons (`ButtonFactory.ts`)

Each button is a P3 FSM with three states: `idle`, `hover`, and `pressed`.
Each state shows a different image. Pressing and then releasing inside the
button is a click. Releasing outside cancels it.

I added one feature to my P3 framework: a **`notify` action**
(`Action.ts`, `FSM.ts`, `FSMInteractor.ts`). Before, FSM actions could only
change images or print. Now the "released inside" transition sends the
message `"click"` to the button's `onNotify` callback, which calls the game
action (for example, `game.feed()`).

### 4. P2 and P3 together (`AppRoot.ts`)

P2's `TopObject` and P3's `Root` were each written to own the whole canvas.
`AppRoot` is a P3 `Root` that draws the P2 tree first (title, bars,
tank) and then the P3 buttons on top.

The P2 layout also decides where the buttons go. The button row is made of
invisible `Strut` placeholders, and every frame each P3 button is moved onto
its placeholder.

### Other small changes to my old frameworks

- `Column._doLocalSizing()` was unfinished in my P2. It now mirrors
  `Row._doLocalSizing()`.
- `TopObject.ts`: two `Err.handle()` calls were updated for P3's version of
  `Err`.

### What the frameworks don't already do

The frameworks only provide layout, drawing, redrawing, and FSM-driven
buttons. The pet simulation, mood state machine, fish movement, tank drawing,
status bars, the `notify` action, and the P2+P3 bridge were all
written for this project.
