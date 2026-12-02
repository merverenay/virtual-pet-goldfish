// This is the game's rules and data; drawing happens somewhere else.
// FishGame keeps track of Goldie's needs, mood, fish, food, sleep z's, and
// the light. The buttons call feed(), play(), clean(), and toggleLight().
// main.ts calls update(dt) each frame to move the game forward.
import { MoodMachine } from "./MoodMachine.js";
import { Goldfish } from "./Goldfish.js";
import { Tank, clamp, rand, dist } from "./Settings.js";
export class FishGame {
    constructor() {
        // The fish's name (the player picks it on the name screen)
        this.name = "Goldie";
        // The name screen: shown at the start and after each game over.
        // While it's up, the player types a name and presses Enter to start.
        this.naming = true;
        this.typedName = "";
        // The four needs (100 = great, 0 = terrible)
        this.food = 70;
        this.water = 85;
        this.happiness = 75;
        this.energy = 80;
        this.moodMachine = new MoodMachine();
        this.fish = new Goldfish();
        this.flakes = [];
        this.sleepZs = [];
        this.lightOn = true;
        this.playTime = 0; // seconds of playing left after pressing Play
        this.timeScale = 1; // the "D" key sets this to 4 for demos
        this.barsPaused = false;
        // the random spot the fish is swimming to
        this._goal = { x: 300, y: 150 };
        // timer for making new "z"s
        this._zTimer = 0;
        // game over: true once any need hits 0; a new fish arrives 4 seconds later
        this.gameOver = false;
        this.gameOverReason = "";
        this._gameOverTime = 0;
    }
    get mood() { return this.moodMachine.current; }
    //-------------------------------------------------------------------
    // Button actions
    //-------------------------------------------------------------------
    feed() {
        if (this.naming || this.gameOver)
            return; // the game isn't running
        if (this.mood === 'sleeping')
            return; // she's asleep
        // drop 4 flakes near the middle, just above the water
        for (let i = 0; i < 4; i++) {
            this.flakes.push({ x: rand(250, 480), y: rand(-30, 0) });
        }
    }
    play() {
        if (this.naming || this.gameOver)
            return; // the game isn't running
        // she won't play when asleep, sick, or tired
        if (this.mood === 'sleeping' || this.mood === 'sick' || this.mood === 'tired')
            return;
        this.playTime = 4;
        this.happiness = clamp(this.happiness + 25, 0, 100);
        this.energy = clamp(this.energy - 15, 0, 100); // playing is tiring
    }
    // Start over with a brand new, healthy fish
    newFish() {
        this.naming = true; // show the name screen for the new fish
        this.typedName = "";
        this.food = 70;
        this.water = 85;
        this.happiness = 75;
        this.energy = 80;
        this.flakes = [];
        this.sleepZs = [];
        this.playTime = 0;
        this.lightOn = true;
        this.moodMachine.current = 'happy';
        this.fish.x = Tank.WATER_W / 2;
        this.fish.y = 150;
        this.gameOver = false;
        this.gameOverReason = "";
    }
    clean() {
        if (this.naming || this.gameOver)
            return; // the game isn't running
        this.water = 100;
    }
    toggleLight() {
        if (this.naming || this.gameOver)
            return; // the game isn't running
        this.lightOn = !this.lightOn;
        // the MoodMachine notices on the next update and falls asleep / wakes up
    }
    //-------------------------------------------------------------------
    // The name screen (main.ts sends it the keys the player presses)
    //-------------------------------------------------------------------
    typeKey(key) {
        if (key === "Enter") {
            // start the game; an empty name means "Goldie"
            this.name = this.typedName.trim() === "" ? "Goldie" : this.typedName.trim();
            this.naming = false;
        }
        else if (key === "Backspace") {
            this.typedName = this.typedName.slice(0, -1); // remove the last letter
        }
        else if (key.length === 1 && this.typedName.length < 12) {
            this.typedName += key; // add a letter (max 12)
        }
    }
    //-------------------------------------------------------------------
    // Moving time forward (called every frame)
    //-------------------------------------------------------------------
    update(dt) {
        // on the name screen, the needs don't change; the fish just swims around
        if (this.naming) {
            this._moveFish(Math.min(dt, 0.1));
            return;
        }
        // during game over, just wait 4 seconds, then start with a new fish
        if (this.gameOver) {
            this._gameOverTime += Math.min(dt, 0.1);
            if (this._gameOverTime > 4)
                this.newFish();
            return;
        }
        dt = Math.min(dt, 0.1) * this.timeScale; // (avoid huge jumps after a pause)
        // 1. needs go down (only 30% as fast while asleep), unless S paused them
        if (!this.barsPaused) {
            const slow = this.mood === 'sleeping' ? 0.3 : 1;
            this.food = clamp(this.food - 1.0 * slow * dt, 0, 100);
            this.water = clamp(this.water - 0.9 * slow * dt, 0, 100);
            this.happiness = clamp(this.happiness - 0.7 * slow * dt, 0, 100);
            // energy goes down while awake, and fills back up while asleep
            if (this.mood === 'sleeping')
                this.energy = clamp(this.energy + 3 * dt, 0, 100);
            else
                this.energy = clamp(this.energy - 0.5 * dt, 0, 100);
        }
        // if any need hits 0, it's game over
        if (this.food <= 0)
            this.gameOverReason = `${this.name} ran out of food.`;
        else if (this.water <= 0)
            this.gameOverReason = "The water got too dirty.";
        else if (this.happiness <= 0)
            this.gameOverReason = `${this.name} got too lonely.`;
        else if (this.energy <= 0)
            this.gameOverReason = `${this.name} got too tired.`;
        if (this.gameOverReason !== "") {
            this.gameOver = true;
            this._gameOverTime = 0;
            return;
        }
        // 2. the mood state machine looks at the needs and updates the mood
        this.moodMachine.update({
            food: this.food, water: this.water, happiness: this.happiness,
            energy: this.energy, lightOn: this.lightOn,
        });
        // 3. things in the water move
        this._moveFlakes(dt);
        this._moveSleepZs(dt);
        // 4. the fish decides where to go and swims there
        this._moveFish(dt / this.timeScale); // the fish moves at normal speed
    }
    // Food sinks; once it reaches the sand it's gone, and the fish forgets about it
    _moveFlakes(dt) {
        for (const f of this.flakes)
            f.y += 32 * dt;
        this.flakes = this.flakes.filter(f => f.y < Tank.SAND_Y - 4);
    }
    // While asleep, a "z" floats up every 1.4 seconds
    _moveSleepZs(dt) {
        this._zTimer -= dt;
        if (this.mood === 'sleeping' && this._zTimer <= 0) {
            this.sleepZs.push({ x: this.fish.x + this.fish.facing * 60, y: this.fish.y - 30, age: 0 });
            this._zTimer = 1.4;
        }
        for (const z of this.sleepZs) {
            z.age += dt;
            z.y -= 18 * dt;
        }
        this.sleepZs = this.sleepZs.filter(z => z.age < 2.5);
    }
    // Where should the fish go?  First match wins:
    //   asleep -> rest near the bottom
    //   food in the water -> go eat the closest flake
    //   otherwise -> swim to random spots (faster while playing, slower when tired)
    _moveFish(dt) {
        const fish = this.fish;
        let goalX = this._goal.x, goalY = this._goal.y, speed = 80;
        if (this.mood === 'sleeping') {
            goalX = 170;
            goalY = Tank.SAND_Y - 60;
            speed = 35;
        }
        else if (this.flakes.length > 0) {
            const flake = this._closestFlake();
            goalX = flake.x;
            goalY = flake.y;
            speed = 120;
            if (fish.canReach(flake.x, flake.y)) {
                this.flakes.splice(this.flakes.indexOf(flake), 1); // eat it
                this.food = clamp(this.food + 10, 0, 100);
            }
        }
        else {
            // reached the random spot?  pick a new one
            if (dist(fish.x, fish.y, goalX, goalY) < 20) {
                this._goal = { x: rand(130, Tank.WATER_W - 130), y: rand(70, Tank.SAND_Y - 70) };
            }
            if (this.mood === 'tired')
                speed = 30;
            if (this.playTime > 0) {
                speed = 200;
                this.playTime -= dt;
                if (Math.random() < dt * 0.8)
                    fish.startFlip(); // flip now and then
            }
        }
        fish.swimToward(goalX, goalY, speed, dt);
    }
    _closestFlake() {
        let best = this.flakes[0];
        for (const f of this.flakes) {
            if (dist(this.fish.x, this.fish.y, f.x, f.y) < dist(this.fish.x, this.fish.y, best.x, best.y))
                best = f;
        }
        return best;
    }
}
//===================================================================
//# sourceMappingURL=FishGame.js.map