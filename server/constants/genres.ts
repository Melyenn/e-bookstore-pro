/** The 20 genres (REQUIREMENTS §5.3): single source of truth for API validation and seeding. */
export const GENRES = [
  'Literary Fiction',
  'Classics',
  'Science Fiction',
  'Fantasy',
  'Mystery & Crime',
  'Thriller & Suspense',
  'Romance',
  'Historical Fiction',
  'Horror',
  'Young Adult',
  'Biography & Memoir',
  'History',
  'Philosophy',
  'Science & Nature',
  'Psychology & Self-Help',
  'Business & Economics',
  'Travel',
  'Cooking & Food',
  'Poetry',
  'German Literature',
] as const;

export type Genre = (typeof GENRES)[number];
