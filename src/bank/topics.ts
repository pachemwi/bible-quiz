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

// Short names for narrow places such as the Points board column titles.
export const TOPIC_SHORT: Record<TopicCode, string> = {
  cr: 'Creation',
  ch: 'Characters',
  pl: 'Places',
  mi: 'Miracles',
  pa: 'Parables',
  je: 'Jesus',
  di: 'Disciples',
  pr: 'Prophets',
  kj: 'Kings & judges',
  wo: 'Women',
  ki: 'Young people',
  ps: 'Psalms & Proverbs',
  bp: 'Promises',
  cl: 'Christian living',
  pf: 'Prayer & faith',
  hs: 'Holy Spirit',
  sa: 'Salvation',
  mv: 'Memory verses',
  gk: 'Bible books',
};
