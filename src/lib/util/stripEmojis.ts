/**
 * Emoji and the invisible code points that build them. Stripping only the
 * pictograph leaves its variation selector behind ("🕊️" is U+1F54A + U+FE0F),
 * which the share-card font has no glyph for, so the card draws a box. Matched
 * by Unicode property rather than code-point ranges so newly added emoji
 * (e.g. U+1FA00 onward: 🫂 🫚 🪎) are covered without a range bump
 * - Extended_Pictographic: every emoji pictograph, assigned or reserved
 * - Regional_Indicator: flag halves
 * - Emoji_Modifier: skin tones (U+1F3FB-1F3FF)
 * - U+FE0E/FE0F: text/emoji variation selectors
 * - U+200D: zero-width joiner (ZWJ sequences)
 * - U+20E3: combining keycap
 * - U+E0020-E007F: tag characters (subdivision flags)
 */
const EMOJI =
  /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u{FE0E}|\u{FE0F}|\u{200D}|\u{20E3}|[\u{E0020}-\u{E007F}]/gu;

/**
 * Symbol blocks used as decorative title marks ("⊗ RDK"): mathematical
 * operators, misc technical, misc symbols, and dingbats
 */
const SYMBOLS = /[\u{2200}-\u{23FF}\u{2600}-\u{27BF}]/gu;

/**
 * Strip only emoji (not symbols), collapsing the whitespace they leave. For
 * body text such as descriptions, where a symbol like "≥" carries meaning
 * @param text Input text.
 */
export const stripEmojiOnly = (text: string): string =>
  text.replace(EMOJI, "").replace(/\s+/g, " ").trim();

/**
 * Strip emojis and decorative symbols from text, collapsing the whitespace
 * they leave. Used for titles (page `<title>`, OG title, share cards) where
 * emoji fonts are unreliable
 * @param text Input text.
 */
const stripEmojis = (text: string): string =>
  text.replace(EMOJI, "").replace(SYMBOLS, "").replace(/\s+/g, " ").trim();

export default stripEmojis;
