import { defineGrid } from "../../lib/beats";

/**
 * Gui · Design mode: pick an element, write an inline note, Enter to send, watch the edit land live,
 * compare Before/After, Undo, and loop. 20 states of 1s, seamless (20s).
 *
 * The grid runs at 60 BPM, half-time of 120: one state per second lands on every other beat of a 120 BPM
 * track. One state per 120 BPM beat (0.5s) was too fast to follow.
 */
export const grid = defineGrid({
  bpm: 60,
  fps: 60,
  beats: 20,
  loop: true,
  states: [
    { beat: 0, state: "Rest: Gui on usegui.com, wide" },
    { beat: 1, state: "Cursor glides to Design mode" },
    { beat: 2, state: "Hover: tooltip Design mode ⌘D" },
    { beat: 3, state: "Click: design mode on, push in" },
    { beat: 4, state: "Hover headline: outline + size" },
    { beat: 5, state: "Outline stretches to the CTA" },
    { beat: 6, state: "Click: pick #1, note opens" },
    { beat: 7, state: "Typing the note" },
    { beat: 8, state: "Typing the note" },
    { beat: 9, state: "Note written (hold)" },
    { beat: 10, state: "↵ Send: chat panel opens" },
    { beat: 11, state: "Agent reads Hero.astro" },
    { beat: 12, state: "Edit lands: CTA grows live" },
    { beat: 13, state: "Agent reply" },
    { beat: 14, state: "Before / After card" },
    { beat: 15, state: "Hold on Before / After" },
    { beat: 16, state: "Cursor to Undo" },
    { beat: 17, state: "Undo: CTA springs back" },
    { beat: 18, state: "Panel collapses to composer" },
    { beat: 19, state: "Camera out, cursor home" },
  ],
});
