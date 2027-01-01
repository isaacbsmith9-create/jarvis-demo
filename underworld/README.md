# UNDERWORLD — vertical slice

A 3D browser open-world crime/empire game set in **San Aurelio**. This slice
covers one district, **The Narrows**.

Stack: React 18 + TypeScript + Vite 5, three.js via @react-three/fiber, zustand.

## Run

```bash
cd underworld
npm install
npm run dev        # http://localhost:5173 (also on your LAN: open it on your phone)
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build
```

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | WASD / arrow keys | Left virtual stick |
| Sprint | Shift | RUN button, or push the stick to its edge |
| Upgrade owned business | F / Space (or the HUD button) | ACT/UPGRD button |
| Mug a pedestrian | F / Space when the `$` marker shows | Tap ACT |
| Rob a store / crack an ATM | Hold F / Space in the red zone / at the ATM | Hold ACT |
| Steal / carjack / get out of a car | G or Enter | CAR / EXIT button |
| Drive | W/S gas and brake-reverse, A/D steer, Space handbrake | Stick, BRAKE button |
| Punch a crew member | F / Space when the FIGHT prompt shows | Tap ACT |
| Draw / holster the pistol | X or 1 | GUN button |
| Fire | C, or click (hold C for repeat fire) | FIRE button (hold) |
| Garage (in the bay): respray / keep / sell | R / T / V, or the panel buttons | Panel buttons |
| Garage (on foot): take a kept car out | Y, or the panel buttons | Panel buttons |
| Turn camera | Q / E, or drag | Drag anywhere off the controls |
| Pause / title | Esc | Menu button |

## Gameplay loop

- **Takeovers** — 8 businesses, each with a gold capture zone on the sidewalk.
  Stand in it for 3–6 s (longer for richer businesses). Leaving drains progress.
- **Income** — owned businesses pay every 5 s. Upgrades (Lv 1→4) multiply income
  by 1 / 1.6 / 2.4 / 3.5×.
- **Heat** — each takeover adds heat (12–34). Heat decays 1.2/s, or 0.25/s while chased.
  - 40+ heat (2 stars): patrols chase you if they see you (line of sight, 26 m).
  - 4+ stars: dispatch — every unit knows where you are.
  - Each star rolls one more unit out of the SAPD 9th Precinct.
  - Units are slightly slower than your sprint: break line of sight or outrun them past 55 m.
  - **Busted** on contact: lose 25% of cash (min $100), heat resets to 10, respawn at the plaza.
- **Street crime** — quick cash with no income, all of it raising heat.
  - **Mugging**: walk up to anyone (a `$` marker appears) and press F. They freeze
    with hands up for 1.3 s; back off past 4 m and they bolt. Takes vary by type:
    locals $15–60, tourists (sun hats) $40–130, big spenders (suits, briefcases)
    $140–380, tough guys (tank tops) $30–90 and they fight back 45% of the time,
    knocking you down. A victim has nothing on them for 2 minutes.
  - **Witnesses**: everyone within 16 m scatters; each one adds +2 heat (max +10).
    A police car within 30 m adds +15.
  - **Hold-ups**: Sunshine 24/7 Mini Mart ($280–520, 5 s, +24 heat) and Brillante
    Fine Jewelry ($1,400–2,400, 9 s, +48 heat). Starting one trips a silent alarm
    (+10 heat right away). Stores restock after 2.5 / 5 minutes.
  - **ATMs**: six kiosks around the district (blue squares on the minimap),
    hold F for 3.5 s for $120–300 (+14 heat), refill after 2 minutes.
- **Cars** — every parked car and any traffic car that's slowed below ~7 mph can be
  taken. Hotwiring a parked car is +3 heat if someone sees it; dragging a driver
  out is +8. Top speed ~76 mph with grip, a handbrake slide, and crunchy
  collisions. Hitting a pedestrian knocks them flat (+10 heat).
  - In a car the police floor it (25 m/s plus a little per star) but they
    can only bust you once you've slowed to a crawl. Lose them, then get out.
  - Dumped cars stay where you leave them.
- **Pistol** — the back-alley dealer (purple dot on the minimap, by a black van) sells one for $450 with 24 rounds; ammo is $60 for 24.
  - Auto-aim locks onto the best target in a cone in front of the camera, with
    line of sight required. Pedestrians get knocked down (+12 heat), crew members
    take 1.5 damage per hit, and hitting a cop car is +30 heat.
  - Each shot is +2 heat and scatters everyone within 28 m.
  - Mugging at gunpoint is quicker (0.5 s), nobody fights back, and it's +4 extra heat.
- **Gang turf** — the Saltwater Kings (teal shirts, dark caps) hold the Chop
  Shop, the Velvet club and the Hotel, three to a door.
  - You can't capture those until all three are down.
  - Get within 12 m and the whole crew rushes you, hitting for 11 every ~1.1 s.
  - Three punches or two shots drop each one, and you pocket the $60–140 they carry.
  - If you leave a cleared spot untaken for 90 s, the crew regroups.
  - Take the business and they're gone for good.
- **Raids** — once you hold 2+ businesses, the Saltwater Kings hit one every
  2.5–4 minutes, usually one at least 45 m from you.
  - A red banner counts down 60 s, and that business pays nothing until it's over.
  - Drop all three raiders in time for +$300 plus the cash they carry.
  - Miss the clock and the business is theirs. The raiders stay posted outside
    it like any crew, and you have to clear them to take it back.
- **Police fire** — at 4+ stars, chasing units shoot at you from up to 26 m with
  line of sight. Each hit does 7 damage on foot or 4 through the bodywork in a car.
  They hit less often when you're moving fast and more often up close. Getting
  knocked out by them clears your heat.
- **Garage** — Aurelio Auto (blue square on the minimap, beside the plaza).
  Stop a car in the blue bay to:
  - respray it for $250: −35 heat, and every chasing unit loses you;
  - keep it (3 spaces, saved);
  - sell it for parts for $160–320 (the buyer takes one car every 45 s).
  Walk up to the door to take a kept car out.
- **Health** — 100 HP that regenerates after 4 s without being hit. At 0 you're
  knocked out: you lose 15% of your cash (min $50) and wake at the plaza.
- **Save** — autosaves to `localStorage` every 5 s, on every takeover/upgrade/bust,
  and when the tab hides. Every storage call is in try/catch; the game runs normally
  with storage blocked. Loaded saves are validated field by field.

All tuning lives in `src/game/config.ts`.

## Code map

```
src/
  App.tsx              canvas, lighting, title screen, menu, world init
  game/
    config.ts          all tuning: player, city, businesses, economy, heat/police
    city.ts            seeded district layout, landmarks, colliders, road graph
    world.ts           per-frame mutable state + collision helpers
    store.ts           zustand store: cash, heat, owned levels, UI state
    GameLoop.tsx       rules: zones, capture, income, upgrades, heat, busts
    police.ts          patrol / chase / bust AI on the intersection graph
    traffic.ts         ambient cars on the road graph
    peds.ts            pedestrian + gang AI: walk, hands-up, fight, flee, down, guard, attack
    crime.ts           muggings, store hold-ups, ATMs, witnesses, the dealer
    combat.ts          punching, pistol hitscan + auto-aim, tracers
    vehicle.ts         parked cars, enter/exit, arcade driving, car collisions
    raids.ts           rival raids on your businesses
    garage.ts          respray, keep, sell, take out
    save.ts            localStorage save/load/autosave
    input.ts           keyboard + touch input, merged into one move intent
    textures.ts        code-drawn placeholder art
    assets.ts          swaps in files from /public/assets when listed in manifest
  kit/                 kitbashed models built at load time from CC0 parts:
    kit.ts             part loader + shared look, bake/merge/swatch helpers
    characters.ts      body + head swaps, bone re-proportioning, extras, aimArm
    people.ts          ped / crew / dealer looks
    cars.ts            7 street models + cruiser, paint mask, far stand-ins
    props.ts           palms, warped streetlight, signal heads
    facades.ts         awnings, wall AC units, rooftop units
  scene/               City (buildings, streets), Street (props, cars), Peds,
                       Businesses, Heists (robbable stores + ATMs), Combat (shots,
                       dealer), Garage, Police, Player
  ui/                  HUD, Minimap, TouchControls
public/assets/         drop-in art (see public/assets/README.md)
public/assets/kits/    the kit parts, one folder per pack (see Models below)
scripts/slim-kits.mjs  strips the parts for the web (shared animations, no textures)
```

Per-frame state (positions, capture progress) stays in plain mutable objects
read inside `useFrame`; the zustand store only changes when something the HUD
shows changes, so React never re-renders at 60 fps.

## Models (kitbashing)

Every model the player sees up close is kitbashed from free CC0 parts by
[Kenney](https://kenney.nl): Car Kit, City Kit (Commercial), City Kit
(Roads), Modular Buildings, Nature Kit and Mini Characters. The parts are
recombined in code (`src/kit/`), not used as-is:

- **Player**: a suit body with another figure's head, re-proportioned bone
  by bone to adult height (1.86 m), with shades, a gold chain, a watch and a
  gunmetal pistol in the hand.
- **People**: mixed bodies and heads per kind; tourists carry shades and
  roller bags, big spenders a briefcase, the Saltwater Kings a beanie head and
  a teal armband.
- **Cars**: kit bodies stretched to street size (4.2-4.9 m long) on wheels
  swapped between models, with a bigger wing, a push bar, racks, a ladder,
  mirrors, plates and exhausts. The body colour only touches each body's
  paint swatch. A car's model rides in its `paint` value (colour + 12 x model).
- **Street**: palms mixed from three kit palms, the kit streetlight warped to
  7.6 m, kit signal heads on the mast arm, kit awnings and AC units.

Moving parts stay separate: wheels are their own spinning instances, and limbs
are bones driven by the pack's animation clips plus hand-posed arms.

Sizes, facing (+Z forward), collisions and movement are unchanged. Until
the parts load, or if they fail, the old code-built models render
(`?nokit` in dev forces this). There are lighter versions for distance:
past 60 m a car is a 70-triangle painted stand-in, far cars get plain drum
wheels, and only the nearest 30 people (14 on touch) get full characters.
With these, the frame has the same triangle count as the old box models.

In dev, `/?lab=player`, `cars`, `peds` (`&pose=holdup|cower|guard|fists`)
and `props` show a model on a 1 m grid with a +Z arrow for checking size and
direction.

## Swapping in generated art

See `public/assets/README.md`. Put a file in `public/assets/...`, list it in
`public/assets/manifest.json`, reload. Signs, the building facade tile and the
asphalt texture are wired up today; anything unlisted falls back to the
code-drawn placeholder without a network request.

## Dev hooks

In `npm run dev` only, `window.__world`, `window.__game` (zustand store) and
`window.__layout` are exposed for debugging and automated smoke tests, and
`window.__aerial = true` switches to an overhead camera.
