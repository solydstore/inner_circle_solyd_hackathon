// ============================================
// FAQ — translation-key references only.
// Actual question/answer text lives in src/i18n/translations.ts under
// the "faq.q1.q" / "faq.q1.a" … keys, sourced from Notion.
// ============================================

export type FAQItem = {
  qKey: string;
  aKey: string;
};

export const FAQ_ITEMS: FAQItem[] = [
  { qKey: "faq.q1.q", aKey: "faq.q1.a" },
  { qKey: "faq.q2.q", aKey: "faq.q2.a" },
  { qKey: "faq.q3.q", aKey: "faq.q3.a" },
  { qKey: "faq.q4.q", aKey: "faq.q4.a" },
];
