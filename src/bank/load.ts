// Loads the supplied question bank and WEB verses from the app's offline cache,
// and merges in the teacher's own questions from the device database.
import type { Question, QuestionBank, VerseFile } from './types';
import { db } from '../db/db';

export const BANK_FILE = 'data/bank-v1.json';
export const VERSES_FILE = 'data/verses-web-v1.json';

let bankPromise: Promise<QuestionBank> | null = null;
let versesPromise: Promise<VerseFile> | null = null;

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json() as Promise<T>;
}

export function loadSuppliedBank(): Promise<QuestionBank> {
  bankPromise ??= getJson<QuestionBank>(BANK_FILE).catch((e) => {
    bankPromise = null; // allow a retry
    throw e;
  });
  return bankPromise;
}

export function loadVerses(): Promise<VerseFile> {
  versesPromise ??= getJson<VerseFile>(VERSES_FILE).catch((e) => {
    versesPromise = null;
    throw e;
  });
  return versesPromise;
}

// Supplied questions followed by the teacher's own questions.
export async function loadAllQuestions(): Promise<Question[]> {
  const [bank, own] = await Promise.all([loadSuppliedBank(), db.ownQuestions.toArray()]);
  return [...bank.questions, ...own];
}
