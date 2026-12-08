/**
 * Freely licensed portraits from Wikimedia Commons, stored in public/portraits/.
 * Each file was cropped to a square around the face, converted to grayscale and resized to
 * 256 px (WebP). Members with no free photo on Commons get an initials monogram instead.
 * Full list with links: CREDITS.md.
 */
export interface Portrait {
  /** File name in public/portraits/. */
  file: string;
  commonsTitle: string;
  commonsUrl: string;
  author: string;
  licence: string;
  licenceUrl: string | null;
  changes: string;
}

const CHANGES = "converted to grayscale, cropped";

export const PORTRAITS: Readonly<Record<string, Portrait | null>> = {
  buffett: {
    file: "buffett.webp",
    commonsTitle: "Warren Buffett at the 2015 SelectUSA Investment Summit (cropped).jpg",
    commonsUrl:
      "https://commons.wikimedia.org/wiki/File:Warren_Buffett_at_the_2015_SelectUSA_Investment_Summit_(cropped).jpg",
    author: "USA International Trade Administration",
    licence: "Public domain",
    licenceUrl: null,
    changes: CHANGES,
  },
  lynch: null,
  bogle: {
    file: "bogle.webp",
    commonsTitle: "Photo of a John C. Bogle By Bill Cramer.jpg",
    commonsUrl:
      "https://commons.wikimedia.org/wiki/File:Photo_of_a_John_C._Bogle_By_Bill_Cramer.jpg",
    author: "Bill Cramer",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    changes: CHANGES,
  },
  graham: {
    file: "graham.webp",
    commonsTitle: "Benjamin Graham (1894-1976) portrait on 23 March 1950.jpg",
    commonsUrl:
      "https://commons.wikimedia.org/wiki/File:Benjamin_Graham_(1894-1976)_portrait_on_23_March_1950.jpg",
    author: "Unknown author",
    licence: "Public domain",
    licenceUrl: null,
    changes: CHANGES,
  },
  munger: {
    file: "munger.webp",
    commonsTitle: "Charlie Munger (cropped).jpg",
    commonsUrl: "https://commons.wikimedia.org/wiki/File:Charlie_Munger_(cropped).jpg",
    author: "Nick",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
    changes: CHANGES,
  },
  marks: {
    file: "marks.webp",
    commonsTitle: "Howard Marks 2.17.12 (cropped).jpg",
    commonsUrl: "https://commons.wikimedia.org/wiki/File:Howard_Marks_2.17.12_(cropped).jpg",
    author: "kellywritershouse",
    licence: "CC BY 2.0",
    licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
    changes: CHANGES,
  },
  housel: null,
  kostolany: {
    file: "kostolany.webp",
    commonsTitle: "Kostolany Heller c.jpg",
    commonsUrl: "https://commons.wikimedia.org/wiki/File:Kostolany_Heller_c.jpg",
    author: "Bennys Buidl Fabrik",
    licence: "CC BY-SA 4.0",
    licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    changes: "cropped to André Kostolany (left), converted to grayscale",
  },
};

/** Short credit for under a portrait, e.g. "Photo: Nick, CC BY 2.0, converted to grayscale, cropped". */
export function shortCredit(p: Portrait): string {
  return `Photo: ${p.author}, ${p.licence}, ${p.changes}`;
}

export function portraitFor(memberId: string): Portrait | null {
  return PORTRAITS[memberId] ?? null;
}
