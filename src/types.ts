export interface Guide {
  id: string;
  title: string;
  url: string;
}

/** A piece of a section, small enough to embed, with everything needed to cite it. */
export interface Passage {
  guideId: string;
  guideTitle: string;
  sectionId: string;
  /** Headings from the guide down to the section, for example ["JWT", "Algorithms"]. */
  path: string[];
  text: string;
  url: string;
}

export interface SectionText {
  guideId: string;
  guideTitle: string;
  sectionId: string;
  path: string[];
  text: string;
  url: string;
  /** Direct children, so a reader can go deeper. */
  subsections: { sectionId: string; heading: string }[];
}

export type SearchMode = "keyword" | "vector" | "combined";
