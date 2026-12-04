---
name: reel-script
description: Write the narration and beat sheet (projects/<slug>/script.json) for a ~90 s "old story → modern-life rule" reel — hook paradox, the familiar version, the story with stakes, the reframe, the adult-life bridge, the named rule and a callback closer. Use when writing, rewriting, tightening or punching up a reel script, choosing which story fits a lesson, or splitting narration into beats for the story-reel pipeline.
---

# Reel script — "the <Name> rule" formula

A reel is ~240–280 spoken words (≈90–100 s with the default voice) split into **28–34
beats**. Each beat is one cut: 4–12 words, one image.

## The seven movements

| # | Movement | Seconds | What it does | Pattern |
|---|---|---|---|---|
| 1 | **Hook paradox** | 0–8 | A surprising one-line summary that sounds like failure or nonsense, then a contrarian verdict | "X was sent to do A and came back with B. And honestly, I think it's the smartest thing he ever did." |
| 2 | **Familiar version** | 8–20 | Signal "you know this one", set the stakes | "In the version most of us grew up with…" + who, where, what's at risk, the deadline |
| 3 | **The story** | 20–55 | Concrete, sensory, escalating. Numbers (13th day, 16 years old, before sunrise). A detail most people don't know ("in Valmiki's telling the herbs actually hide from him"). Short sentences at the climax | present tense; "And…", "So…", "But then…" |
| 4 | **Reframe** | 55–65 | Name the usual moral, then pivot to the *decision* | "Now we usually tell this as a story about strength, but look at the decision." |
| 5 | **Adult-life bridge** | 65–80 | Map it onto 3–4 specific modern situations the viewer has lived | "And honestly I think a lot of adult life is built like a chakravyuh." Then: EMIs, subscriptions, notice periods, four job applications, college choices |
| 6 | **The rule** | 80–92 | Name it after the hero and give an imperative with a condition | "So here's the <Hero> rule. When <situation>, <action>." + 1–2 concrete instructions |
| 7 | **Callback closer** | last 4–6 s | Twist the story's own detail into the takeaway | "Abhimanyu never got to hear the second half of that lesson. You can just ask for it." |

## Voice and style

* First person, spoken, slightly informal: "honestly", "now think about that moment",
  "look at the decision". Contractions everywhere. No rhetorical questions in a row.
* Short sentences carry the climax ("Once. Twice. Three times."). One idea per sentence.
* Every abstract claim gets a concrete image the animator can draw. If you can't picture
  the beat as one paper-cutout scene, rewrite it.
* The lesson must come from the hero's **decision**, not their power. Strength, magic and
  divine favour are never the lesson.
* Modern examples must be specific and universal (EMI, notice period, subscription, four job
  applications), never preachy, never about the narrator's life.
* Accuracy: use the widely known version; when you mention a specific telling, it must be
  real. Paraphrase. Never copy existing creators' scripts and never fabricate scripture
  quotes. Treat deities and traditions respectfully.
* Works beyond Indian mythology: Greek/Norse myths, Aesop, Panchatantra, Jataka tales, Zen
  koans, history anecdotes, science stories — anything with a decision at its core.

## Beats → script.json

Split narration into beats at natural breath points; a beat may end mid-sentence. Give each
beat the scene it needs. Consecutive beats that should stay on one continuous shot use
`"cont": true` (no `scene`). Aim for shots of 2–5 s; >6.5 s needs a lot of motion.

```json
{
  "title": "The Ganesha Rule",
  "voice": { "voice": "am_michael", "speed": 1.07, "gap": 0.26 },
  "pronounce": { "Kartikeya": "Kaarthikayya", "Parvati": "Paarvathi" },
  "captions": { "max_chars": 26 },
  "beats": [
    { "id": "b01", "scene": "hookRace", "text": "Two brothers were told to race around the entire world," },
    { "id": "b02", "scene": "hookRoom", "text": "and the one who won never left the room." },
    { "id": "b05", "scene": "fruitReveal", "text": "carrying a single fruit, the fruit of knowledge," },
    { "id": "b06", "cont": true, "scene": "fruitReveal", "text": "and he offers it to Shiva." },
    { "id": "b33", "scene": "endCard", "text": "Same race. Different question.", "pause_after": 0.3 }
  ]
}
```

Beat fields: `text` (exactly what is spoken and captioned), `scene` (function name in
scenes.js), `cont` (continue previous shot), `pause_after` (extra silence, s), `break`
(force a TTS sentence break after this beat), `data` (free object passed to the scene as
`s.data`). Write numbers the way they should be captioned ("13th", "16"); fix pronunciation
via `pronounce`, never by misspelling the caption.

## Before handing off

Read the narration aloud in your head at ~2.7 words/s and check:

1. The hook works with the sound off (captions alone) in the first 3 s.
2. There's a visual token for the hero (the red object) that appears in the hook and the end.
3. The rule is one sentence a viewer could repeat to a friend.
4. The closer calls back a story detail, not a new idea.
5. Word count 240–280. Then list the beats with their scene ideas for the reel-scenes step.
