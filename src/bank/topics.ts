// Topic names (spec section 8). Bible data, so kept beside the bank types.
import type { TopicCode } from './types.ts';

export const TOPIC_NAMES: Record<TopicCode, string> = {
  cr: 'Creation',
  ch: 'Bible characters',
  pl: 'Bible places',
  mi: 'Miracles',
  pa: 'Parables of Jesus',
  je: 'Life of Jesus',
  di: 'The twelve disciples',
  pr: 'Prophets',
  kj: 'Kings and judges',
  wo: 'Women of the Bible',
  ki: 'Children and young people',
  ps: 'Psalms and Proverbs',
  bp: 'Bible promises',
  cl: 'Christian living',
  pf: 'Prayer and faith',
  hs: 'The Holy Spirit',
  sa: 'Salvation',
  mv: 'Memory verses',
  gk: 'Books of the Bible and general',
};
