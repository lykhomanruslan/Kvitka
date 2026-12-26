<p align="center">
  <img src="docs/cover.webp" width="100%" alt="Kvitka — Everyday skills, seen through your eyes. A first-person video game for physical AI research.">
</p>

<p align="center">
  <a href="https://lykhomanruslan.github.io/Kvitka/"><img src="docs/live-demo.svg" width="264" height="66" alt="Live Demo — try Kvitka in your browser"></a>
  <br>
  <sub>No sign-in required · Try a 12-second mission without a camera</sub>
</p>

<p align="center">
  <a href="#mobile"><b>Mobile</b></a> &nbsp; · &nbsp;
  <a href="#desktop"><b>Desktop</b></a> &nbsp; · &nbsp;
  <a href="#how-review-works"><b>How review works</b></a> &nbsp; · &nbsp;
  <a href="#run-locally"><b>Run locally</b></a>
</p>

**Kvitka** turns everyday tasks into first-person video missions. Mount a phone, show how you do something with your hands, then earn XP and tokens. The prototype explores how people could collect demonstrations for robots.

**The camera works. AI review and payouts are simulated.** Everything runs in the browser. No video leaves your device through the app.

## Mobile

![Three phone screens showing the mission catalog, a first-person dishwashing demo, and a reward of 120 tokens and 100 XP.](docs/play.webp)

**[Try it without a camera](https://lykhomanruslan.github.io/Kvitka/)** &nbsp; Wash dishes → Try a 12-second demo → Start demo → Check with AI

Let all three shots play. On a fresh profile, the balance climbs from **2,480 to 2,600**. Try **Chop vegetables** next to reach level 6, unlock **Sew a button** and collect the 100-token daily bonus.

## Desktop

![Kvitka on desktop with a four-column mission grid, saved and completed tabs, rewards, a search box, filters and a setup guide.](docs/desktop.webp)

Choose from **16 missions** across six skills. Search by task, compare rewards or save a mission for later. Recommendations rotate at local midnight. Each mission pays once per day.

<details>
<summary><b>See the desktop progress dashboard</b></summary>

![Desktop view showing the level meter, next unlock, seven-day streak and four unlocked achievements.](docs/desktop-progress.webp)

</details>

## How review works

![The AI review screen mapped to its implementation. Live clips need at least eight seconds and mean brightness strictly between 25 and 243. Hands and task completion are simulated and always pass.](docs/validation.webp)

Tapping **Check with AI** starts [a local JavaScript review](dist/capture.js#L486-L520). The scan animation runs in the browser. There is no inference server, trained model or training job.

| What you see | What the code does |
| --- | --- |
| **Clip length** | Counts active recording time. A clip under eight seconds triggers a retry. |
| **Lighting & clarity** | [Samples live video](dist/capture.js#L252-L275) every 600 ms at 32 × 18 pixels. The mean brightness must be above 25 and below 243. It does not measure focus or blur. |
| **Hands in frame** and **Task completion** | Both checks return `true`. A well-lit clip of the wrong task can pass. |
| **Quality score** | [Calculates a display value](dist/capture.js#L548-L555) from time and brightness. It represents neither accuracy nor confidence. |
| **Reward** | [Checks eligibility](dist/model.js#L175-L187) and credits the mission’s fixed XP and tokens. The score does not change the reward. |

**Try a failed review.** Finish the demo after five seconds, then tap **Check with AI**. The app asks for a retake and awards nothing. The demo plays three generated stills and uses a fallback brightness of 126, also used if the live sampler has no readings.

<details>
<summary><b>Inspect the brightness and score calculations</b></summary>

Each sampled pixel contributes `0.299 × R + 0.587 × G + 0.114 × B`. The app averages the 576 pixels in each sample and then the samples recorded while the timer was running. The live preview warns below 32 or above 238 to give you time to adjust before the final check.

```js
const timeOK = seconds >= 8
const lightOK = light > 25 && light < 243
const quality = Math.min(99, 95 + Math.round(seconds) % 4)
              - Math.round(Math.abs(light - 125) / 34)
```

With a 12-second demo and brightness 126, the screen shows **95%**. The two measured rules determine whether to retry. The percentage is cosmetic.

</details>

## Record and export

![Phone setup screens showing how to fit the head mount, plan a dishwashing demonstration and review the three sample frames.](docs/setup.webp)

1. Open [Kvitka](https://lykhomanruslan.github.io/Kvitka/) on a phone. Choose **Setup guide → Enable camera**. Center the phone horizontally in the mount with the rear camera facing out. Check that the view includes both hands and excludes other people and private details.
2. Choose **Start mission** and review the three prompts. The camera gives you ten seconds to get ready. You can pause, resume, finish early or retake. Audio capture stays off.
3. Choose **Save video** to download immediately or enable **Keep a copy on this device** before review. Kvitka keeps an approved clip in IndexedDB only if you opt in.
4. Open **Profile → Saved clips → activity → View recording → Export sample**. The [exporter](dist/clips.js) bundles the original silent WebM or MP4 with `sample.json`.

```text
kvitka-2026-12-26-dishes.zip
├── recording.webm    Original silent recording (or recording.mp4)
└── sample.json
    ├── task          Mission, skill and three prompts
    ├── capture       Perspective, dimensions, duration and file details
    └── review        simulated = true
```

The prompts describe the requested task. They do not verify what happened or when. Review the footage and permissions before sharing a sample. The export excludes the player’s name, device ID and payment details. The video itself can still contain identifying information.

## Progress and rewards

![Mobile screens showing XP, the seven-day streak, badges, the wallet with a 2,600-token balance, activity history and profile skills.](docs/account.webp)

Three distinct missions in one day earn a **100-token bonus**. Wallet withdrawals use fictional destinations and 100 tokens per simulated dollar, with a 500-token minimum. No money changes hands.

The app stores progress and preferences in local storage. They stay in that browser and site. Clearing browser data can remove both progress and saved clips. Export any recording you want to keep.

## Run locally

Open [dist/index.html](dist/index.html) from a downloaded copy for a camera-free demo. To run the local server with Node.js 22 or newer, use the commands below. The app needs no build or package installation.

```sh
git clone https://github.com/lykhomanruslan/Kvitka.git
cd Kvitka
node serve.cjs
```

Open [127.0.0.1:4217](http://127.0.0.1:4217/) on the same computer. For phone capture, serve the contents of `dist/` over HTTPS. Camera support depends on browser permissions and MediaRecorder availability.

Run `node make-offline.cjs` to create a self-contained **Kvitka.html** with the artwork, fonts and scripts embedded.

<details>
<summary><b>Source map and test commands</b></summary>

| File | Responsibility |
| --- | --- |
| [app.js](dist/app.js) | Navigation, mission filters, progress, wallet and profile |
| [model.js](dist/model.js) | Mission catalog, daily rotation, XP, badges and transaction history |
| [panels.js](dist/panels.js) | Details, setup entry points, settings and demo withdrawals |
| [capture.js](dist/capture.js) | Device checks, guided recording, review and reward animation |
| [clips.js](dist/clips.js) | Local storage of video, playback, export and deletion |
| [ARTWORK.md](ARTWORK.md) | Illustration prompts, example scenes and asset map |

Run the game-state checks from the `tests` folder with `node scenarios.cjs`. For the full suite, install Chrome and leave the server running. In a second terminal at the project root, run

```sh
node make-offline.cjs
cd tests
npm install
npm test
npm run offline
```

The Playwright tests use isolated profiles and synthetic camera input. They cover responsive layouts, recording and retakes, permission denial, rewards, sample export, accessibility and offline use.

</details>

---

Kvitka uses [Plus Jakarta Sans](dist/assets/Plus-Jakarta-Sans.LICENSE.txt), [Lucide](dist/assets/Lucide.LICENSE.txt) and [JSZip](dist/assets/JSZip.LICENSE.txt). The 3D illustrations and first-person demo stills were generated for this project.
