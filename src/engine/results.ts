// Results and Topics to revise (spec section 10). Pure, so it can be unit-tested.
import type { TopicCode } from '../bank/types.ts';

/** One judged question: right or wrong, with its topics. */
export interface Outcome {
  id: string;
  topics: TopicCode[];
  right: boolean;
}

export type TopicScores = Partial<Record<TopicCode, { right: number; asked: number }>>;

export interface ResultLike {
  id: string;
  played_at: number;
  player_name?: string;
  topic_scores?: TopicScores;
}

/** Right out of asked for each topic, from a list of judged questions. */
export function topicScoresOf(outcomes: readonly Outcome[]): TopicScores {
  const scores: TopicScores = {};
  for (const o of outcomes) {
    for (const tp of o.topics) {
      const s = (scores[tp] ??= { right: 0, asked: 0 });
      s.asked++;
      if (o.right) s.right++;
    }
  }
  return scores;
}

/** Adds or replaces the outcome for a question (a question asked twice counts once, the last answer). */
export function addOutcome(list: readonly Outcome[] | undefined, o: Outcome): Outcome[] {
  return [...(list ?? []).filter((x) => x.id !== o.id), o];
}

// Names are matched without caring about capitals or extra spaces: "chanda " is "Chanda".
const norm = (s?: string) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
export const sameName = (a?: string, b?: string) => norm(a) === norm(b);

/** The different player names, spelt as most recently typed, A to Z. */
export function resultNames(results: readonly ResultLike[]): string[] {
  const byKey = new Map<string, { name: string; at: number }>();
  for (const r of results) {
    const key = norm(r.player_name);
    if (!key) continue;
    const prev = byKey.get(key);
    if (!prev || r.played_at > prev.at) byKey.set(key, { name: r.player_name!.trim().replace(/\s+/g, ' '), at: r.played_at });
  }
  return [...byKey.values()].map((v) => v.name).sort((a, b) => a.localeCompare(b));
}

/** Results for one name (or all when no name), newest first. */
export function resultsFor<R extends ResultLike>(results: readonly R[], name?: string): R[] {
  const list = name ? results.filter((r) => sameName(r.player_name, name)) : [...results];
  return list.sort((a, b) => b.played_at - a.played_at);
}

export interface TopicRow {
  topic: TopicCode;
  right: number;
  asked: number;
}

/** Topics to revise: totals over the results, lowest share right first; more asked first when equal. */
export function topicsToRevise(results: readonly ResultLike[]): TopicRow[] {
  const total = new Map<TopicCode, TopicRow>();
  for (const r of results) {
    for (const [tp, s] of Object.entries(r.topic_scores ?? {}) as [TopicCode, { right: number; asked: number }][]) {
      if (!s?.asked) continue;
      const row = total.get(tp) ?? { topic: tp, right: 0, asked: 0 };
      row.right += s.right;
      row.asked += s.asked;
      total.set(tp, row);
    }
  }
  return [...total.values()].sort((a, b) => a.right / a.asked - b.right / b.asked || b.asked - a.asked || a.topic.localeCompare(b.topic));
}

/** The weakest topic, or undefined when every topic was answered all right. */
export function weakestTopic(rows: readonly TopicRow[]): TopicCode | undefined {
  const first = rows[0];
  return first && first.right < first.asked ? first.topic : undefined;
}
