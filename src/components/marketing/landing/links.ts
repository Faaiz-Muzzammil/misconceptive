/** In page sections the header and footer link to, in page order. */
export const SECTION_LINKS = ["how", "try", "features", "teachers", "faq"] as const;
export type SectionLink = (typeof SECTION_LINKS)[number];
