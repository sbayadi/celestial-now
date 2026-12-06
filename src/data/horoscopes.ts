export const horoscopes = {
  Aries: 'Pick one thing you can begin before you feel ready. A small first step can tell you more than another round of planning.',
  Taurus: 'Give a familiar ritual your full attention, whether it is making coffee or walking home. Notice what makes it worth keeping.',
  Gemini: 'Ask someone a question whose answer you cannot guess. Give the conversation room to go somewhere unexpected.',
  Cancer: 'Check in with someone you care about, then make room for a need of your own. Care can travel in both directions.',
  Leo: 'Share something you enjoyed making while it is still a work in progress. Let someone see the part that made you smile.',
  Virgo: 'Find one small friction in your routine and make it easier. Leave the rest for a day when it actually needs your attention.',
  Libra: 'When a shared decision comes up, say what you would genuinely prefer. A clear preference gives everyone something to work with.',
  Scorpio: 'Notice a feeling you have been quick to brush aside. Give it a name before deciding what to do with it.',
  Sagittarius: 'Take a detour through an unfamiliar idea, place, or page. See what catches your curiosity when you have no destination in mind.',
  Capricorn: 'Choose one promise you can realistically keep today. Give steady progress the same credit you would give a finished result.',
  Aquarius: 'Bring an unusual idea into an ordinary conversation. Listen for the part someone else can build on.',
  Pisces: 'Make a few quiet minutes for whatever helps your mind wander. If an image or phrase stays with you, write it down.',
} as const

export type ZodiacSign = keyof typeof horoscopes

export function isZodiacSign(value: string): value is ZodiacSign {
  return Object.hasOwn(horoscopes, value)
}
