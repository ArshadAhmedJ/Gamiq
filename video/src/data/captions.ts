// Subtitles / voice-over text. Times are absolute seconds in GamiqDemo. Edit freely.
export type Caption = {from: number; to: number; text: string};

export const CAPTIONS: Caption[] = [
  // Beat 1
  {from: 2.4, to: 8, text: 'This is a performance lead at a game studio.'},
  {from: 8, to: 14.5, text: 'Ten testers say the game stutters "somewhere near the bridge".'},
  {from: 14.5, to: 24.5, text: 'Finding it means digging through long recordings, and "fixed" means it seemed fine.'},
  // Beat 2
  {from: 25.5, to: 31.5, text: 'Meet Gamiq, for Jira. A stutter bug can\'t close until a later playtest proves the fix.'},
  {from: 31.5, to: 40, text: "Every playtest records how long each frame took, and where the player was."},
  {from: 40, to: 50, text: 'Gamiq groups the slow frames by place and puts them on the level map.'},
  {from: 50, to: 59.5, text: 'Three problem spots. Three Jira bugs, one for each.'},
  // Beat 3
  {from: 60.5, to: 75, text: 'The bridge stutters in 31 of 40 runs.'},
  {from: 75, to: 89.5, text: 'This is one bug, not ten reports.'},
  // Beat 4
  {from: 91, to: 104, text: "The fix is in build 512, but Gamiq won't let the bug close on a promise."},
  {from: 106, to: 118, text: 'Without a new playtest at that spot, Jira refuses.'},
  {from: 119, to: 138, text: 'Then a playtest crosses the bridge with no slow frames. Proven fixed, and the bug closes.'},
  // Real, not noise / keeps it fixed
  {from: 140.5, to: 145, text: 'Slow frames went from 5.8% to 0.0%, too big a change to be luck.'},
  {from: 145, to: 149.5, text: 'If the stutter returns in a later build, the same bug reopens.'},
  // Beat 5
  {from: 151, to: 162, text: 'No playtest went back to the tunnel, so that bug stays open.'},
  {from: 162, to: 174, text: 'No news is not good news.'},
  // Beat 6
  {from: 176, to: 184, text: 'Recorders for Unity, Unreal and Godot are included.'},
  {from: 184, to: 191, text: 'Builds send their playtests straight to Gamiq.'},
  {from: 191, to: 199, text: 'Everything runs on Atlassian Forge, with no outside servers.'},
  {from: 199, to: 209, text: 'Each result goes to the Teamwork Graph, linked to its bug, and a Rovo agent can explain it.'},
  // Beat 7
  {from: 210.5, to: 220, text: 'Three problem spots. One proven fixed. None closed on a guess.'},
  {from: 220, to: 229, text: 'Next: memory spikes, load times and crash locations on the same map.'},
];
