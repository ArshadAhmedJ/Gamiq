![Gamiq: every frame tells a story](docs/cover.png)

# Gamiq

**Find every stutter in your game. Prove every fix.**

Gamiq is a Jira app for game teams. It finds where a game stutters, creates one Jira bug for each spot, and keeps that bug open until a later playtest shows the problem is gone.

Built for Atlassian Codegeist 2026, category Apps for Software Teams, with the Teamwork Graph.

## Why

"It's laggy somewhere near the bridge." Ten testers report the same stutter in ten tickets, an engineer searches long recordings for the place, and the bug closes because someone says it seems fine. Gamiq gives each stutter a place on the map and asks for proof before it closes.

## How it works

1. **Record.** A small recorder in the game notes how long each frame took and where the player was. Recorders for Godot, Unity and Unreal are in [engine-hooks](engine-hooks). The Godot one has been run in a real game; the Unity and Unreal ones have not been compiled yet.
2. **Find.** Gamiq groups the slow frames from all playtests by place (DBSCAN clustering). Each group is a hotspot.
3. **Track.** Every hotspot gets one Jira bug. New playtests update that bug instead of adding another.
4. **Prove.** A developer sets the build that contains the fix. The bug can only be closed once a playtest of that build, or a later one, has passed through the spot with no slow frames.
5. **Watch.** If the stutter returns in a newer build, the same bug is reopened with the new numbers.

![The level map with the Bridge hotspot selected](docs/level-map.png)

No playtest at that spot means no proof, so the bug stays open:

![A bug that can't be closed because no playtest went back](docs/not-proven.png)

A clean playtest closes it:

![The same bug, proven fixed](docs/proven.png)

## Built on Atlassian

| Part | What it does |
|---|---|
| Project page and bug panel (Custom UI) | The level map, and the measurements on each bug |
| Workflow validator | Jira refuses to close a bug that isn't proven fixed |
| Teamwork Graph connector | Sends every playtest result to the graph, linked to its bug |
| Rovo agent | Answers questions from the measurements, and refuses to close a bug |
| MCP tools | Let outside AI assistants read results and leave notes |
| Web trigger, async queue, Forge SQL | Receive, process and store playtests, with no outside servers |

AI never decides whether a bug is fixed. Fixed rules in [src/core](src/core) do.

## Try it

You need a Jira site where you are an administrator, with a company-managed software project. Sample playtests are built in.

1. Install Gamiq, open your project and choose Apps > Gamiq.
2. In Integrations, choose the project. In Settings, press **Load demo data**. Three hotspots and three bugs appear: Bridge, Market plaza and Tunnel exit.
3. Open the Bridge bug and its Gamiq panel. Set **Fixed in build** to 512 and press **Verify and close**. It is refused, because no later playtest has been there.
4. In Settings, press **Load next capture (build 512)**, then try the bug again. It is proven fixed and closes.
5. Try the same on Tunnel exit. It stays open, because no playtest went back there.
6. Optional: to make Jira's own Done step follow the rule, add the validator **Gamiq - require re-visit evidence** to that transition in the project's workflow.
7. **Reset demo** removes the sample playtests, the hotspots and the bugs the app created.

## Set up your own copy

```
npm install -g @forge/cli
forge login
forge register            # then put the printed app id into manifest.yml (app.id)
npm install
npm test
cd static/map-ui   && npm install && npm run build && cd ../..
cd static/panel-ui && npm install && npm run build && cd ../..
forge lint
forge deploy -e production
forge install -e production --site <your-site>.atlassian.net --product jira
```

Run `npm test` for the tests of the detection and proof rules.

## Send playtests from your build server

The Integrations page shows the trigger URL and token. Then:

```
base64 -w0 gamiq_run.csv > gamiq_run.b64
curl -sS --retry 3 --retry-delay 2 -X POST "$HITCHMAP_TRIGGER_URL" \
  -H "Content-Type: text/plain" \
  -H "X-HitchMap-Token: $HITCHMAP_TOKEN" \
  --data-binary @gamiq_run.b64
```

The Forge web trigger strips line breaks from the request body, so the CSV is sent as base64 (on macOS, use `base64 -i gamiq_run.csv | tr -d '\n'`). A JSON body `{"csv": "..."}` is accepted too.

Captures can carry the source revision they were built from. The recorders write optional `commit` and `vcs` columns when `GAMIQ_COMMIT` and `GAMIQ_VCS` (`git`, `perforce`, `plastic`, `svn` or `other`) are set in the environment, or when the same-named settings are filled in. A commit is 1-64 of `A-Z a-z 0-9 . _ -`. A value that does not match is dropped, never written. A GitHub Actions step:

```
- name: Run the playtest and push the capture
  env:
    HITCHMAP_TRIGGER_URL: ${{ secrets.GAMIQ_TRIGGER_URL }}
    HITCHMAP_TOKEN: ${{ secrets.GAMIQ_TOKEN }}
  run: |
    export GAMIQ_COMMIT=$(git rev-parse --short HEAD)
    export GAMIQ_VCS=git
    ./run_playtest.sh   # starts the game; the recorder writes gamiq_<run>.csv
    base64 -w0 gamiq_*.csv > gamiq_run.b64
    curl -sS --retry 3 --retry-delay 2 -X POST "$HITCHMAP_TRIGGER_URL" \
      -H "Content-Type: text/plain" \
      -H "X-HitchMap-Token: $HITCHMAP_TOKEN" \
      --data-binary @gamiq_run.b64
```

The same two `export` lines work in any shell-based CI.

Responses (static): `202` accepted, `400` bad CSV or unknown frame budget for the platform, `401` bad token, `413` over 5 MB, `503` a temporary error on our side (curl's `--retry` retries it, and never retries a 400, 401 or 413; the body is read from a file so it can be re-sent). Add `?budget_ms=16.7` to the URL to give the frame budget for a platform the app has not seen. Sending the same run id twice is harmless.

## Good to know

- Gamiq creates bugs as the app, so the app needs permission to create issues in the chosen project.
- The workflow validator works with company-managed projects. **Verify and close** applies the same rule everywhere.
- If the check itself fails with an error, the bug stays open. A fault never counts as proof.

## Privacy

Last changed on 2026-12-22.

- **What Gamiq stores:** playtest recordings (frame times, positions in the game level, build numbers), the hotspots found in them, and the keys of the Jira bugs it created. It doesn't ask for player names or accounts.
- **Account IDs:** when someone posts a note through the MCP tools, Gamiq keeps their Atlassian account ID with the time, to stop the same note being posted twice in a row.
- **Notes and reasons** that people type into Gamiq are kept with the bug.
- **Where:** in Atlassian Forge storage for your own site. Gamiq sends nothing to services outside Atlassian.
- **Teamwork Graph:** receives the build, the result and the bug it belongs to.
- **Questions:** open an issue in this repository.

## Licence

[GPL-3.0](LICENSE). The bundled map tiles are © OpenStreetMap contributors (ODbL), prepared by Protomaps. Geist and Noto Sans are used under the SIL Open Font License.
