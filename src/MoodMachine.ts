// This keeps track of Goldie's mood: happy, hungry, sad, sick, tired, or sleeping.
// Each mood has checks for when to switch, and the first matching check wins.
//
// The entry and exit numbers are different on purpose. Goldie gets hungry
// below 30 food, but stays hungry until food is back to 50. That way her mood
// doesn't keep bouncing back and forth when a need is near a cutoff.

export type Mood = 'happy' | 'hungry' | 'sad' | 'sick' | 'tired' | 'sleeping';

// What the machine looks at
type Needs = { food: number, water: number, happiness: number, energy: number, lightOn: boolean };

// One transition: if test(needs) is true, go to `to`
type Transition = { to: Mood, test: (n: Needs) => boolean };

// The transition table.  Earlier lines win, so the most urgent problems come
// first: darkness, then dirty water, then tiredness, then hunger, then boredom.
const TABLE: { [state in Mood]: Transition[] } = {
    happy: [
        { to: 'sleeping', test: n => !n.lightOn },
        { to: 'sick', test: n => n.water < 30 },
        { to: 'tired', test: n => n.energy < 30 },
        { to: 'hungry', test: n => n.food < 30 },
        { to: 'sad', test: n => n.happiness < 30 },
    ],
    hungry: [
        { to: 'sleeping', test: n => !n.lightOn },
        { to: 'sick', test: n => n.water < 30 },
        { to: 'tired', test: n => n.energy < 30 },
        { to: 'happy', test: n => n.food >= 50 },        // leave at 50, not 30
    ],
    sad: [
        { to: 'sleeping', test: n => !n.lightOn },
        { to: 'sick', test: n => n.water < 30 },
        { to: 'tired', test: n => n.energy < 30 },
        { to: 'hungry', test: n => n.food < 30 },
        { to: 'happy', test: n => n.happiness >= 50 },   // leave at 45, not 25
    ],
    sick: [
        { to: 'sleeping', test: n => !n.lightOn },
        { to: 'happy', test: n => n.water >= 50 },       // leave at 50, not 25
    ],
    tired: [
        { to: 'sleeping', test: n => !n.lightOn },          // the cure: turn the light off
        { to: 'sick', test: n => n.water < 30 },
        { to: 'happy', test: n => n.energy >= 50 },      // leave at 50, not 25
    ],
    sleeping: [
        { to: 'happy', test: n => n.lightOn },           // wake up when the light comes on
    ],
};

export class MoodMachine {

    // the current state; she starts out happy
    public current: Mood = 'happy';

    // Look at the needs and move to a new state if a transition matches.
    // We repeat a few times so e.g. waking up (sleeping -> happy) can go straight
    // on to "hungry" in the same update if she is starving.
    public update(needs: Needs): void {
        for (let step = 0; step < 3; step++) {
            const match = TABLE[this.current].find(t => t.test(needs));
            if (!match) return;                 // no transition matched: stay put
            this.current = match.to;
        }
    }
}

