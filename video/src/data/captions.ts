// Captions over the screen recordings; elsewhere the picture already says the words. Times are absolute seconds in GamiqDemo.
export type Caption = {from: number; to: number; text: string};

export const CAPTIONS: Caption[] = [
  {from: 39.5, to: 48, text: 'Forty sample playtests go in.'},
  {from: 48, to: 59.5, text: 'Three hotspots come out, each with its own Jira bug.'},
  {from: 70.5, to: 79, text: 'The Bridge bug shows where, how often and how slow.'},
  {from: 79, to: 89.5, text: 'One bug with the evidence attached.'},
  {from: 94.5, to: 101, text: 'The developer says build 512 fixes it.'},
  {from: 101, to: 105.7, text: 'Gamiq refuses to close it.'},
  {from: 111.5, to: 118.5, text: 'A new playtest of build 512 comes in.'},
  {from: 118.5, to: 129.5, text: 'It crossed the bridge with no slow frames, so the bug closes.'},
  {from: 150.5, to: 161.5, text: 'No playtest went back to the tunnel, so that bug stays open.'},
  {from: 175.5, to: 188.5, text: 'Builds can send their playtests straight to Gamiq.'},
];
