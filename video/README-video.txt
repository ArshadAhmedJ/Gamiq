Hitch Map demo video (Remotion 4, 1920x1080, 30 fps)

Setup:     npm install
Studio:    npm run studio
Draft:     npm run render:draft     -> out/draft.mp4 (half resolution, fast)
Final:     npm run render           -> out/hitch-map-demo.mp4
Teaser:    npm run render:teaser    -> out/teaser.mp4 (20 s)
Thumbnail: npm run render:thumb     -> out/thumbnail.png (1280x720)

Compositions: GamiqDemo (3:40), GamiqTeaser (0:20), Thumbnail (still)

Swap recordings: drop beat2/3/4a/4b/5/6.mp4 into public/recordings/ (see SHOTS.md).
Voice-over:      public/voiceover.mp3 (optional).
Subtitles:       src/data/captions.ts
Brand:           src/theme.ts (colors, fonts, name, tagline, logoFile)
Timings:         src/data/timing.ts
