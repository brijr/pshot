import type { BeatGrid } from "../../lib/beats";

export const grid: BeatGrid = {
  bpm: 60,
  fps: 60,
  beats: 12,
  loop: true,
  states: [
    { beat: 0, state: "Wide establishing shot of Slide 1" },
    { beat: 1, state: "Camera pushes smoothly into Slide 1 focal detail" },
    { beat: 2, state: "Hold on Slide 1 detail; cursor settles on subject" },
    { beat: 3, state: "Pull wide and transition to Slide 2" },
    { beat: 4, state: "Push into Slide 2 focal detail" },
    { beat: 5, state: "Hold on Slide 2 detail" },
    { beat: 6, state: "Pull wide and transition to Slide 3" },
    { beat: 7, state: "Push into Slide 3 focal detail" },
    { beat: 8, state: "Hold on Slide 3 detail" },
    { beat: 9, state: "Pull wide and transition back to Slide 1" },
    { beat: 10, state: "Settle cleanly on Slide 1 wide frame" },
    { beat: 11, state: "Hold establishing shot; cursor returns home to loop" },
  ],
};
