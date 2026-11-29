import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return { exists: false, hasBom: false, vars: {}, issues: [] };
  }
  const raw = fs.readFileSync(filePath);
  const hasBom = raw[0] === 0xef && raw[1] === 0xbb && raw[2] === 0xbf;
  const text = raw.toString('utf8').replace(/^\uFEFF/, '');
  const vars = {};
  const issues = [];

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = rawLine.indexOf('=');
    if (eqIdx === -1) continue;
    const key = rawLine.slice(0, eqIdx);
    const val = rawLine.slice(eqIdx + 1);
    const cleanKey = key.trim();
    if (key !== cleanKey) issues.push(`${cleanKey}: space before "="`);
    if (/^\s/.test(val)) issues.push(`${cleanKey}: space after "="`);
    if (/\s$/.test(val)) issues.push(`${cleanKey}: trailing whitespace`);
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      issues.push(`${cleanKey}: wrapped in quotes`);
    }
    vars[cleanKey] = val.trim();
  }

  return { exists: true, hasBom, vars, issues };
}

async function main() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  const parsed = parseEnvFile(envPath);
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || parsed.vars.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL?.trim() || parsed.vars.GEMINI_MODEL || 'gemini-2.5-flash';
  const grokKeyPresent = Boolean(
    process.env.GROK_API_KEY?.trim() || parsed.vars.GROK_API_KEY,
  );

  const summary = {
    envLocalExists: parsed.exists,
    hasBom: parsed.hasBom,
    formatIssues: parsed.issues,
    geminiKeyPresent: geminiKey.length > 0,
    geminiKeyLength: geminiKey.length,
    geminiModel: model,
    grokKeyPresent,
  };

  console.log('Env Check:', JSON.stringify(summary));

  if (!geminiKey) {
    console.log(
      'Direct Gemini Test: SKIPPED (GEMINI_API_KEY is missing/empty in .env.local). Classification: missing_key.',
    );
    process.exitCode = 1;
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const response = await ai.models.generateContent({
      model,
      contents: 'Reply with the single word: ok',
    });
    const hasText = typeof response.text === 'string' && response.text.trim().length > 0;
    console.log(
      'Direct Gemini Test:',
      JSON.stringify({
        httpStatus: 200,
        model,
        textReturned: hasText,
        ok: hasText,
      }),
    );
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number(err.status)
        : undefined;
    const rawMsg = err instanceof Error ? err.message : 'Unknown error';
    const sanitizedError = rawMsg.replace(/AIza[0-9A-Za-z_-]+/g, '[REDACTED]').slice(0, 200);
    console.log(
      'Direct Gemini Test:',
      JSON.stringify({
        httpStatus: status ?? 'unknown',
        model,
        textReturned: false,
        sanitizedError,
      }),
    );
    process.exitCode = 1;
  }
}

void main();
