import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const [scriptFile, outPrefix] = process.argv.slice(2);
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error('ELEVENLABS_API_KEY missing');
const voiceId = process.env.ELEVENLABS_VOICE_ID ?? 'JBFqnCBsd6RMkjVDRZzb';
const modelId = process.env.ELEVENLABS_MODEL_ID ?? 'eleven_v4';
const text = (await readFile(resolve(scriptFile), 'utf8')).trim();

const resp = await fetch(
  `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps?output_format=mp3_44100_128`,
  {
    method: 'POST',
    headers: { 'xi-api-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      text,
      model_id: modelId,
      language_code: 'en',
      voice_settings: { stability: 0.55, similarity_boost: 0.68 },
    }),
  },
);
if (!resp.ok) {
  throw new Error(`ElevenLabs HTTP ${resp.status}: ${await resp.text()}`);
}
const data = await resp.json();
const audio = data.audio_base64 ?? data.audioBase64;
const alignment = data.alignment ?? data.normalized_alignment;
if (!audio) throw new Error('No audio returned');
await writeFile(resolve(outPrefix + '.mp3'), Buffer.from(audio, 'base64'));
await writeFile(resolve(outPrefix + '.json'), JSON.stringify({ modelId, voiceId, alignment }, null, 2));
console.log(`Saved ElevenLabs narration (${modelId}, ${text.length} chars)`);
