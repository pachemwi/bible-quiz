// Changes the teacher makes to their own data. Every write stamps updatedAt.
import { db, newId, type Quiz } from './db';
import { updateMarks } from './marks';
import type { Question } from '../bank/types';

export async function saveOwnQuestion(q: Question) {
  await db.ownQuestions.put({ ...q, source: 'own', updatedAt: Date.now() });
}

export async function addOwnQuestions(qs: Question[]) {
  const now = Date.now();
  await db.ownQuestions.bulkPut(qs.map((q) => ({ ...q, source: 'own', updatedAt: now })));
}

// Supplied questions cannot be deleted, only hidden (spec section 7.4).
export async function deleteOwnQuestion(id: string) {
  if (!id.startsWith('OWN-')) throw new Error('Only your own questions can be deleted.');
  await db.transaction('rw', db.ownQuestions, db.marks, db.quizzes, async () => {
    await db.ownQuestions.delete(id);
    await db.marks.delete(id);
    // Take it out of any saved quiz.
    const now = Date.now();
    await db.quizzes.toCollection().modify((quiz) => {
      if (quiz.question_ids.includes(id)) {
        quiz.question_ids = quiz.question_ids.filter((x) => x !== id);
        quiz.updatedAt = now;
      }
    });
  });
}

export const setFavourite = (id: string, favourite: boolean) => updateMarks([{ id, patch: { favourite } }]);
export const setHidden = (id: string, hidden: boolean) => updateMarks([{ id, patch: { hidden } }]);
export const markAsked = (ids: string[]) => updateMarks(ids.map((id) => ({ id, patch: { askedAt: Date.now() } })));

// "Start fresh": forget which questions have been asked (spec section 6).
export async function startFresh() {
  const now = Date.now();
  await db.marks.where('askedAt').above(0).modify((m) => {
    delete m.askedAt;
    m.updatedAt = now;
  });
}

export async function saveQuiz(name: string, question_ids: string[], id?: string): Promise<string> {
  const now = Date.now();
  const existing = id ? await db.quizzes.get(id) : undefined;
  const quiz: Quiz = {
    id: existing?.id ?? newId('QZ'),
    name: name.trim(),
    question_ids,
    created_at: existing?.created_at ?? now,
    updatedAt: now,
  };
  await db.quizzes.put(quiz);
  return quiz.id;
}

export const deleteQuiz = (id: string) => db.quizzes.delete(id);

/** Deletes every result and empties the wrong-answers list (Settings, spec 11.6). */
export async function deleteAllResults() {
  const now = Date.now();
  await db.transaction('rw', db.results, db.marks, async () => {
    await db.results.clear();
    await db.marks.filter((m) => !!m.wrong).modify((m) => {
      m.wrong = false;
      m.updatedAt = now;
    });
  });
}
