/**
 * Doctor list order (card 5.2, FR-P10, BR-8). Highest average stars first, then more ratings first.
 * Doctors with no ratings come after every rated doctor, and names break the remaining ties.
 */
export type Rankable = {
  fullName: string;
  averageStars: number | null;
  ratingCount: number;
};

export function compareByRating(a: Rankable, b: Rankable): number {
  if (a.averageStars === null && b.averageStars !== null) return 1;
  if (a.averageStars !== null && b.averageStars === null) return -1;
  if (a.averageStars !== null && b.averageStars !== null && a.averageStars !== b.averageStars) {
    return b.averageStars - a.averageStars;
  }
  if (a.ratingCount !== b.ratingCount) return b.ratingCount - a.ratingCount;
  return a.fullName.localeCompare(b.fullName);
}
