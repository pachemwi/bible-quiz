// Updates per-question marks without losing the other fields.
import { db, type QuestionMark } from './db';

type Patch = Partial<Omit<QuestionMark, 'id' | 'updatedAt'>>;

export async function updateMarks(updates: { id: string; patch: Patch }[]) {
  const now = Date.now();
  await db.transaction('rw', db.marks, async () => {
    for (const { id, patch } of updates) {
      const existing = await db.marks.get(id);
      await db.marks.put({ ...(existing ?? { id }), ...patch, id, updatedAt: now });
    }
  });
}
