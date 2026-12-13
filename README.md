# EMBERBANNER

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/helloESA/emberbanner-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/helloESA/emberbanner-tactics/reward.svg)

Entered in [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on make.fun.

**Every banner you plant turns the tide.** A painterly storybook tactics campaign:
Sera of Millbrook raises a banner sewn from her mother's wedding cloth against the
Ashen Court, who tax the valley in grain, then in sons, then in names.

- **14 classes**, each with a unique skill and a promotion form — Bannerlord, Knight,
  Lancer, Archer, Ranger, Ember Mage, Cleric, Dancer, Thief, Berserker, Paladin,
  Warlock, Engineer, Griffin Rider
- **12 missions** with different objectives: rout, defend, escape, seize, boss
- **36 arms, charms and draughts** in the camp market between missions
- **49 named foes** of the Ashen Court
- Initiative turn order (fastest first), movement + range overlays, and a full
  **forecast before every strike** — damage, hit, crit, counter, flank and affinity
  notes, plus the reason a shot missed
- Terrain that changes the plan: pinewood cover, crags, rivers, bridges, forts,
  villages, ember shrines
- **Banners**: plant one and allies within 2 tiles gain +2 ATK/DEF and heal each
  round — foes who reach it tear it down, so it baits as well as buffs
- Enemy AI that confirms kills, hunts your cleric and dancer, tears down banners,
  and heals its own wounded
- Optional permadeath, EXP and level-ups, promotions at level 10, recruits who
  join across the campaign, and a choose-your-company card before every mission
  so all 14 classes can take the field; WebAudio music and effects, keyboard + mouse

## Play

Serve `game/` with any static server and open `index.html` — no build step, no network.

## Hand in

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's library.
