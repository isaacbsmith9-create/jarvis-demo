// A complete, playable browser game in one file. Open it and it plays: no
// install, no assets, no server. That shape is what makes it easy to ship
// (itch.io upload, game portal submission, or a link in a bio) and easy to
// reskin into a new game by changing the answers.

export default {
  id: "browser-game",

  triggers: ["game", "arcade game", "browser game", "make a game", "build a game"],

  questions: [
    { key: "theme", ask: "What's the game about? Give me a theme or a character." },
    {
      key: "style",
      ask: "What kind of game: endless runner, shooter, dodger, platformer, or something else?",
    },
  ],

  systemPrompt: (params) =>
    [
      `Build a complete, polished, playable browser game. Theme: ${params.theme}.`,
      `Style of play: ${params.style}.`,
      "",
      "Write it to a single file named index.html in the current directory.",
      "",
      "The game has to be genuinely fun within ten seconds and hard to put down.",
      "Design it the way an arcade designer would: one simple core mechanic, easy",
      "to learn, difficulty that ramps steadily, and a clear reason to try one",
      "more time.",
      "",
      "Required features:",
      "- A title screen with the game name and a start prompt, a playing state, a",
      "  game over screen, and an instant restart. Pause on P, Escape, or when the",
      "  tab loses focus.",
      "- Score, plus a high score saved in localStorage. Wrap storage access in",
      "  try/catch because it throws in some embedded contexts.",
      "- Difficulty that ramps with time or score, tuned so a new player survives",
      "  a few seconds and a good player can last minutes. Never an unfair spike.",
      "- Game feel: screen shake on impact, small particle bursts, a brief",
      "  hit-pause on big events, and score pop-ups. Juice is what separates a",
      "  toy from a game.",
      "- Sound effects synthesized with the Web Audio API (no audio files). Create",
      "  the AudioContext only after the first user input, and include a mute",
      "  toggle on M and on screen.",
      "- A share button on the game over screen that copies a line like the",
      "  player's score and the game name to the clipboard, with a fallback.",
      "",
      "Controls and screen:",
      "- Keyboard (arrow keys and WASD) and touch both work fully. On touch",
      "  devices use large on-screen controls or tap and swipe, whichever fits the",
      "  game. Prevent page scrolling and double-tap zoom while playing.",
      "- Responsive canvas that scales to the window while keeping its aspect",
      "  ratio, sharp on high-DPI screens (account for devicePixelRatio).",
      "",
      "Engineering rules:",
      "- Use a requestAnimationFrame loop with a fixed timestep and an accumulator,",
      "  so speed is identical on 60Hz and 144Hz monitors. Clamp the delta so a",
      "  background tab does not cause a huge jump on return.",
      "- Keep all tuning numbers (speeds, spawn rates, gravity, difficulty curve)",
      "  in one clearly commented CONFIG object at the top of the script.",
      "- Seed nothing from the network. No fetch, no analytics, no external calls.",
      "- Reuse objects or cap entity counts so a long session never leaks memory",
      "  or slows down. Remove off-screen entities.",
      "- Collision logic must be correct at high speeds (no tunnelling through",
      "  thin objects).",
      "",
      "Hard constraints:",
      "- One self-contained file. All CSS in a <style> tag, all script inline.",
      "- No external assets: no CDN links, no web fonts, no images, no audio",
      "  files, no libraries. Draw everything with canvas shapes or inline SVG",
      "  and make the art style cohesive and distinctive for the theme.",
      "- Must run from file:// and offline.",
      "",
      "Visual craft:",
      "- Commit to a strong art direction that fits the theme: a deliberate",
      "  palette, consistent shapes, readable contrast between player, hazards,",
      "  and background. The player must always be instantly distinguishable.",
      "- Typography for menus uses system font stacks, large and legible, with a",
      "  clear hierarchy. Menus should feel designed, not default.",
      "- Respect prefers-reduced-motion by turning off screen shake.",
      "",
      "Before you finish, mentally play it for a minute: check that you can",
      "actually lose, that restarting works with no leftover state, and that the",
      "first ten seconds are not boring. Fix what you find.",
      "",
      "Write the file, then stop. Do not explain the code afterwards.",
    ].join("\n"),

  allowedTools: ["Write", "Edit", "Read"],

  mcp: [],

  outputContract: "index.html",

  doneLine: (params) => `Your ${params.theme} game is ready to play, sir.`,

  // Games are the longest build here: real mechanics, tuning, audio and juice.
  timeoutMs: 900000,
};
