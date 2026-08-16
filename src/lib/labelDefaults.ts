// The 8 decorative phrases' default text, in on-page order — shared
// between MemoryExperience.tsx (what actually renders) and the dashboard's
// label-customization UI (placeholders/defaults), so they can never drift.
// Kept in its own tiny module (no font/animation imports) so importing it
// from the admin dashboard doesn't pull the whole animation bundle in.
export const LABEL_DEFAULTS = [
  "Soulmate",
  "True Love",
  "Always & Forever",
  "Love You",
  "You & Me",
  "Forever",
  "My Love",
  "Always Yours",
];
