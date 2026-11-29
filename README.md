# Parizz

An open-world Paris street game. Wander a big city, talk to new people, and see who clicks. Built with Vite + Three.js (everything is boxes and cylinders in code, no art assets).

```
npm install
npm run dev      # http://localhost:5173
npm test         # scoring isolation + items.json + all conversation content
```

Debug: add `?unlockAll` to the URL to unlock every cosmetic. In the console: `__rizz.town`, `__rizz.pool()`, `__rizz.rel(id)`, `__rizz.day()`.

## Phase 2 prototype (milestone 1 of the redesign)
Menu → **💘 Phase 2 (prototype)** (or open `/?phase2`). You juggle five people over 4 days with 3 actions a day:
text, date (pick an activity that suits them), ask them to be your boyfriend/girlfriend, or let them go. Interest and
Trust fade when ignored (faster for higher ratings), someone may find out about the others, and your final points are
the sum of your partners' ratings. The rest of the redesign (ratings on the street, reading body language, the club,
endings) is planned in later milestones.

## How it plays (redesign in progress)
- **Phase 1, the streets (4 days, about 2.5 minutes each on a clock that pauses in chats):** every person has a hidden 1-10 rating (shown as a range like "6-8" until you talk, exact in Easy mode). Higher ratings are harder and pay more.
- **Reading people:** you can see their mood from across the street: relaxed, busy (phone), or closed off (arms crossed, turned away). Press E to approach, then pick an opener. A bad read gets you shut down; the right opener earns set points (rating x how it went, plus a streak bonus) and confidence.
- **Conversations (about 3 beats):** replies are answered in character and their body language shows how it landed (a smirk for someone who likes banter, a lean-in for sincerity, arms crossed when you push). Easy mode adds tone icons and a connection meter. Some people come with a friend you have to win over.
- **Boundaries:** two bad moments in a row end the chat. Pushing after someone pulls back is never rewarded: they are wary of you for days.
- **Numbers and texting:** ask for a number at the end of a chat (only given if the vibe is right), then use the Phone (T).
- **Phase 2, dating (4 days, 3 actions a day):** see the Phase 2 section above. Everyone you got a number from with decent rapport becomes a candidate (at least 3, always).
- **Looks don't give rizz:** appearance never affects scoring. `src/game` can't import avatar code (`npm test` enforces this).
- **Controls:** WASD/arrows move, Shift run, mouse looks, V first/third person, E approach, T phone. Settings has camera sensitivity and Easy mode.
- **The nightclub:** reach 150 street points and a cutscene plays (a sweep over a packed dance floor of silhouettes, then the lights hit). After that the glowing door on the east side of the city (Le Club) opens. Inside: a DJ, a glowing dance floor, a bar and a lounge, with 12 regulars a night rated 7-10. It's loud, so chats are shorter (2 beats), some of what they say is drowned out, and body language is easier to read. The club beat is synthesized (Settings has a Sound toggle).
- **Stage performers and the VIP lounge:** a live stage with poles and four costumed performers (fully clothed and stylised, nothing explicit). After a club chat that is going well you can ask someone, once, to the **VIP lounge**, a quieter room where you can actually hear each other (the music is muffled, nothing is drowned out, and the questions get more personal). It is always her choice: she says yes only if the connection is real, choosier (higher-rated) people need more, and a "no" is simply a no with no penalty. Asking again after a no is pushing: she leaves, you lose confidence, and she is wary of you for a few days. A good VIP chat earns bonus points.
- **Endings (Phase 3):** after Phase 2 you see each partner and their quirks, then your rank (Tourist, Local, Regular, Charmer, Fuckboi, Rizz God) from the sum of your partners' ratings, then a run report with how each skill went.
- **Hidden ending:** reach Rizz God and Ansel Lim drops from the sky. He leaves you one idea: dating is a skill, not a verdict on you. Choose the people you were chasing and it is a cartoon cut-to-black and a *Skill Issue* card (you earn the Skill Issue Bandage charm: the first rejection each day costs nothing). Choose yourself and it is a calm epilogue and the Halo charm (+3 starting confidence). Nothing graphic is ever shown. One charm can be equipped at a time (menu: Charms).
- **Learning layer:** every reply tone is a named skill. You get a one-line insight after each chat, a lesson at the end of each day, a run report at the end, and a Playbook (menu) with your record per skill plus the jargon. Easy mode adds a hint under each reply. Settings has "Plain English only" to hide jargon like *qualifying* and *neg* and show just the plain meaning.
- **History:** your last 20 runs show as cards (menu: History), with your best score. Each run is self-contained, but your Wardrobe unlocks, charms and records persist.
- **Dates in the city (Phase 2):** pick a date and you and your date walk to the venue together in the 3D city (a glowing marker shows where), then the date plays out there. Dates have four or five beats: a topic they love, the weather, something deeper, and goodnight.
- **Five-minute days, always running:** each street day is 5 real minutes and the clock keeps running while you talk, so spamming approaches costs you time. If time runs out mid-chat, the day ends when the chat does.
- **Mouse:** the camera follows the mouse with no cursor and no crosshair in both views. Middle-click shows or hides the cursor (to click buttons).
- **Coaching:** after every reply you get a short explanation of why it worked or not (their personality, mood, the weather, your confidence, how warm the chat was) and what would have been better. Settings can turn it off.
- **They remember you:** in later chats, bring up something they told you before (a reply built from their own interests) and you earn extra connection, confidence and points.
- **Weather:** each day has weather (sunny, cloudy, rain, fog, snow). It is drawn in the world, changes how many people have time to chat, nudges which kinds of replies land, and gives you a weather moment to talk about.
- **More to talk about:** 24 conversation topics (perfume, animals, games, coffee, astrology, sports and more), four per person.
- **Tutorial:** a hands-on walkthrough (not a popup): walk up to a glowing person, approach them, and the game points at your confidence, your points, the coaching card and the day timer as they change. The ❓ button replays it.
- **City and club:** six building designs (Haussmann, glass towers, brick, art deco, pastel townhouses, Belle Epoque turrets). The club has a stage with pole performers, go-go cages, lounge podiums, an aerial hoop performer, lasers and an aquarium wall. All performers are fully clothed and stylised, with no explicit content.
- **Basketball accessory:** equip the Basketball in the Wardrobe, then press B to dribble and F to shoot. There is a hoop in the plaza (near the bistro), and aiming at it gives you a real shot.
- **Club performers:** six stage performers (rated 9-10) wait in the lounges beside the stage, roped off until you reach 300 points. After that you can talk to them like anyone else. They are people with a craft, so asking about the work lands better than lines about looks. The performers, cage dancers and lounge dancers now use different routines (pole, wave, spin, salsa, aerial, strut) that change every few seconds, and wear a glittering aura. Everyone stays fully clothed, and the game has no strippers and no lap dances.
- **Dev tab:** the main menu's Dev button holds Phase 2, the nightclub, endings, score and day shortcuts, weather and time of day, and unlocks.
- **Debug:** open the game with `?ending=god` (or `?ending=local`) to jump straight to an ending.
- **Still to come:** the endings (including the hidden one), the debrief/Playbook, run history cards, more sound effects.

## Adding things
- **Cosmetic:** append to `src/data/items.json` (see `_readme` inside).
- **New personality:** copy `src/game/convos/barista.js`, give it `taste`, `voice`, `intro` (4 beats), `later` (3), `texts` (3), register it in `convos/index.js`, and add a look in `src/avatar/npc.js`. `npm test` validates the content.
- **Unfamiliar words:** add them to `src/data/glossary.json`; they get underlined in chats.

## Layout
- `src/game/` scoring, conversation + text engines, people, relationships, days, content (`convos/`)
- `src/avatar/` items, avatar state, 3D builder, expressions, NPC looks
- `src/world/` `paris.js` (the map) and `town.js` (player, crowd, camera, lighting)
- `src/ui/` menu, HUD, chat, phone, settings, Wardrobe creator
