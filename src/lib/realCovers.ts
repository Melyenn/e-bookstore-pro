/** Real covers of books in the catalog (data/top-books-2025.json), for decorative illustrations. */
export interface RealCover {
  id: number;
  title: string;
  author: string;
  category: string;
  coverImage: string;
}

const c = (id: number, title: string, author: string, category: string, file: string): RealCover => ({
  id,
  title,
  author,
  category,
  coverImage: `/covers/${file}.jpg`,
});

export const COVERS = {
  onyxStorm: c(72, 'Onyx Storm', 'Rebecca Yarros', 'Fantasy', '72-onyx-storm'),
  sunrise: c(73, 'Sunrise on the Reaping', 'Suzanne Collins', 'Young Adult', '73-sunrise-on-the-reaping'),
  fourthWing: c(74, 'Fourth Wing', 'Rebecca Yarros', 'Fantasy', '74-fourth-wing'),
  housemaid: c(76, 'The Housemaid', 'Freida McFadden', 'Thriller & Suspense', '76-the-housemaid'),
  weddingPeople: c(77, 'The Wedding People', 'Alison Espach', 'Literary Fiction', '77-the-wedding-people'),
  greatBig: c(78, 'Great Big Beautiful Life', 'Emily Henry', 'Romance', '78-great-big-beautiful-life'),
  atmosphere: c(80, 'Atmosphere', 'Taylor Jenkins Reid', 'Historical Fiction', '80-atmosphere'),
  quicksilver: c(81, 'Quicksilver', 'Callie Hart', 'Fantasy', '81-quicksilver'),
} as const;
