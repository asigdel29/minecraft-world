// Original synth score and material sounds. Nothing downloads or starts before a gesture.
import { useGame, notify, setOption } from "../Experience/stores/gameStore.js";
import { B, blocks } from "../voxel/blocks.js";

let context;
let music;
let sequence;
let beat = 0;
const chords = [[50, 57, 61, 66], [45, 52, 59, 64], [47, 54, 57, 62], [43, 50, 57, 61]];
const melody = [78, 73, 81, 76, 74, 69, 73, 71];

/** Shape a note from silence to avoid clicks on both edges of a sound. */
function note(output, frequency, start, duration, level, type = "sine") {
  const gain = context.createGain();
  const wave = context.createOscillator();
  wave.type = type;
  wave.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level, start + Math.min(duration / 6, 0.8));
  gain.gain.exponentialRampToValueAtTime(0.00001, start + duration);
  wave.connect(gain).connect(output);
  wave.start(start);
  wave.stop(start + duration);
}

/** One four-second bar of the looping park score, with a slowly changing top voice. */
function bar() {
  const time = context.currentTime;
  const hz = (pitch) => 440 * 2 ** ((pitch - 69) / 12);
  chords[beat % 4].forEach((pitch, i) => {
    note(music, hz(pitch), time + i * 0.23, 5.9, 0.09);
  });
  note(music, hz(melody[beat % 8]), time + 1.3, 3.7, 0.07);
  beat++;
}

/** Resume from a user gesture so Safari can grant audio access. */
export function enableAudio(enabled) {
  if (!enabled) {
    clearInterval(sequence);
    sequence = null;
    context?.suspend();
    setOption("sound", false);
    return;
  }
  try {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)();
      music = context.createGain();
      music.connect(context.destination);
      useGame.subscribe(({ options }) => { music.gain.value = options.music; });
    }
    music.gain.value = useGame.getState().options.music;
    context.resume().catch(() => setOption("sound", false));
    if (!sequence) {
      bar();
      sequence = setInterval(bar, 4000);
    }
    setOption("sound", true);
  } catch {
    notify("Audio is unavailable in this browser.");
  }
}

/** Give soft materials a low thud, timber a tap, and glass a bright two-note ring. */
export function playSound(action, block = B.wood) {
  const { sound, effects } = useGame.getState().options;
  if (!context || !sound || effects === 0) return;
  const time = context.currentTime;
  const glass = blocks[block].transparent || blocks[block].light;
  const soft = blocks[block].category === "Garden";
  const pitch = action === "buttonClick" ? 760 : soft ? 124 : glass ? 920 : block === B.wood ? 290 : 420;
  const volume = effects * (action === "step" ? 0.11 : 0.26);
  const duration = action === "break" ? 0.15 : 0.09;
  note(context.destination, pitch, time, duration, volume, "triangle");
  note(context.destination, pitch * (action === "break" ? 0.61 : 1.49), time + 0.025, duration, volume * 0.42);
}
