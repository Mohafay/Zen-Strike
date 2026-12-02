// Normalizes the audio of rendered videos to -14 LUFS (YouTube / TikTok / Reels playback level),
// true peak -1.5 dBTP, using two-pass ffmpeg loudnorm. The video stream is copied, not re-encoded.
//   node scripts/normalize-audio.mjs output/short.mp4 [output/long.mp4 ...]
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';

const TARGET = {I: -14, TP: -1.5, LRA: 11};

for (const file of process.argv.slice(2)) {
  const filter = `loudnorm=I=${TARGET.I}:TP=${TARGET.TP}:LRA=${TARGET.LRA}`;
  const pass1 = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `${filter}:print_format=json`, '-f', 'null', '-']);
  const json = pass1.stderr.toString().match(/\{[\s\S]*?\}/g)?.at(-1);
  if (!json) throw new Error(`loudnorm analysis failed for ${file}`);
  const m = JSON.parse(json);
  const measured = `measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`;
  const tmp = file.replace(/\.mp4$/, '.normalizing.mp4');
  const pass2 = spawnSync('ffmpeg', [
    '-hide_banner', '-y', '-i', file, '-c:v', 'copy', '-af', `${filter}:${measured},aresample=48000`,
    '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', tmp,
  ]);
  if (pass2.status !== 0) throw new Error(pass2.stderr.toString().slice(-500));
  fs.renameSync(tmp, file);
  console.log(`${file}: ${m.input_i} LUFS -> ${TARGET.I} LUFS`);
}
