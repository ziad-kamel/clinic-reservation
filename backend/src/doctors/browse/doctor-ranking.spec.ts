import { compareByRating, type Rankable } from './doctor-ranking';

const doctor = (fullName: string, averageStars: number | null, ratingCount: number): Rankable => ({
  fullName,
  averageStars,
  ratingCount,
});

const order = (list: Rankable[]) => [...list].sort(compareByRating).map((d) => d.fullName);

describe('doctor list order by rating (card 5.2, BR-8)', () => {
  it('puts the higher average first', () => {
    expect(order([doctor('Low', 3.5, 10), doctor('High', 4.8, 2)])).toEqual(['High', 'Low']);
  });

  it('breaks a tie on average by the number of ratings', () => {
    expect(order([doctor('Few', 4.5, 2), doctor('Many', 4.5, 9)])).toEqual(['Many', 'Few']);
  });

  it('puts doctors with no ratings after every rated doctor', () => {
    expect(order([doctor('Unrated', null, 0), doctor('Rated', 1, 1)])).toEqual(['Rated', 'Unrated']);
  });

  it('orders unrated doctors by name', () => {
    expect(order([doctor('Zed', null, 0), doctor('Amr', null, 0)])).toEqual(['Amr', 'Zed']);
  });

  it('a new doctor with one 5-star rating ranks above an established 4.9 doctor (accepted trade-off, R-2)', () => {
    expect(order([doctor('Established', 4.9, 40), doctor('New', 5, 1)])).toEqual(['New', 'Established']);
  });
});
