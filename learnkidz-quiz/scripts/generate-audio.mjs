// Generates every voiceover, sound effect and the music track from data/questions.json
// with the ElevenLabs API, then measures real durations into src/generated/audio-manifest.json.
// Idempotent: existing files are kept. Use --force to regenerate everything.
//   node scripts/generate-audio.mjs [--force] [--only=vo|sfx|music]
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync, spawnSync} from 'node:child_process';
import {loadEnv, voLines, SFX, MUSIC} from './audio-plan.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const env = loadEnv(path.join(ROOT, '.env'));
const API_KEY = env.ELEVENLABS_API_KEY;
const VOICE_ID = env.ELEVENLABS_VOICE_ID;
const MODEL_ID = env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';
const FORCE = process.argv.includes('--force');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1];
const AUDIO = path.join(ROOT, 'public', 'audio');

if (!API_KEY || !VOICE_ID || VOICE_ID.startsWith('your_')) {
  console.error('Missing ELEVENLABS_API_KEY or ELEVENLABS_VOICE_ID in .env');
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function post(url, body, outFile, label) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {'xi-api-key': API_KEY, 'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    });
    if (res.ok) {
      fs.mkdirSync(path.dirname(outFile), {recursive: true});
      fs.writeFileSync(outFile, Buffer.from(await res.arrayBuffer()));
      console.log(`  ok   ${label}`);
      return;
    }
    const text = await res.text();
    const retryable = res.status === 429 || res.status >= 500;
    console.warn(`  ${res.status} ${label}: ${text.slice(0, 200)}`);
    if (!retryable) throw new Error(`${label} failed with ${res.status}`);
    await sleep(attempt * 10_000);
  }
  throw new Error(`${label} failed after retries`);
}

const want = (kind) => !ONLY || ONLY === kind;
const needs = (file) => FORCE || !fs.existsSync(file);

if (want('vo')) {
  console.log('Voiceover');
  for (const line of voLines()) {
    const file = path.join(AUDIO, 'vo', `${line.id}.mp3`);
    if (!needs(file)) continue;
    await post(
      `https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
      {
        text: line.text,
        model_id: MODEL_ID,
        voice_settings: {stability: 0.5, similarity_boost: 0.75, style: 0.3, speed: line.speed},
      },
      file,
      line.id,
    );
  }
}

if (want('sfx')) {
  console.log('Sound effects');
  for (const sfx of SFX) {
    const file = path.join(AUDIO, 'sfx', `${sfx.id}.mp3`);
    if (!needs(file)) continue;
    await post(
      'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128',
      {text: sfx.prompt, duration_seconds: sfx.seconds, prompt_influence: 0.6},
      file,
      sfx.id,
    );
  }
}

if (want('music')) {
  console.log('Music');
  const file = path.join(AUDIO, 'music', `${MUSIC.id}.mp3`);
  if (needs(file)) {
    await post(
      'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128',
      {prompt: MUSIC.prompt, music_length_ms: MUSIC.seconds * 1000, force_instrumental: true},
      file,
      MUSIC.id,
    );
  }
}

// Measure real durations of everything on disk. For voiceover, the duration is where the
// speech ends (trailing silence below -45 dB is ignored), so scenes are timed to the voice.
const probeDuration = (file) =>
  Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
      .toString()
      .trim(),
  );
const speechEnd = (file, duration) => {
  const log = spawnSync('ffmpeg', ['-i', file, '-af', 'silencedetect=noise=-45dB:d=0.1', '-f', 'null', '-'])
    .stderr.toString();
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const lastStart = starts.at(-1);
  if (lastStart === undefined || lastStart === 0) return duration;
  const lastEnd = ends.length === starts.length ? ends.at(-1) : duration;
  return lastEnd >= duration - 0.08 ? lastStart : duration;
};

const manifest = {};
for (const dir of ['vo', 'sfx', 'music']) {
  const full = path.join(AUDIO, dir);
  if (!fs.existsSync(full)) continue;
  for (const f of fs.readdirSync(full).filter((x) => x.endsWith('.mp3')).sort()) {
    const file = path.join(full, f);
    const duration = probeDuration(file);
    const value = dir === 'vo' ? speechEnd(file, duration) : duration;
    manifest[`${dir}/${f.replace(/\.mp3$/, '')}`] = Number(value.toFixed(3));
  }
}
const manifestFile = path.join(ROOT, 'src', 'generated', 'audio-manifest.json');
fs.mkdirSync(path.dirname(manifestFile), {recursive: true});
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');
console.log(`Measured ${Object.keys(manifest).length} files -> src/generated/audio-manifest.json`);
