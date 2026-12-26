/**
 * The main lab tests one lab offer covers, with the price after the offer (D-309, D-350). A guest books them from the
 * offer card (D-353). Pure, so the rule is unit tested without a database. The same rule is used on the offer card.
 */
import { offerForTest, offerPriceFor, type LabOffer } from '../lab/lab.rules';

export interface MainLabTest {
  id: string;
  nameAr: string;
  nameEn: string;
  price: number;
}

export interface OfferLabTestPrice extends MainLabTest {
  finalPrice: number;
}

/** The main tests where this offer is the one that applies to the test (the lowest price, D-350). */
export function labTestsOfOffer(
  offerId: string,
  labOffers: readonly LabOffer[],
  mainTests: readonly MainLabTest[],
): OfferLabTestPrice[] {
  const offer = labOffers.find((item) => item.id === offerId);
  if (!offer) return [];
  return mainTests
    .filter((test) => offerForTest(labOffers, { id: test.id, price: test.price })?.id === offerId)
    .map((test) => ({
      ...test,
      finalPrice: offerPriceFor(offer, test.id, test.price).finalPrice,
    }));
}
