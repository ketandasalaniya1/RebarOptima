import { ObjectId } from 'mongodb';
import { assertStockBelongsToCompany } from './stock-ownership';

const companyA = new ObjectId();
const companyB = new ObjectId();
const own = { _id: new ObjectId(), companyId: companyA };
const ownLegacy = { _id: new ObjectId(), companyId: String(companyA) };
const foreign = { _id: new ObjectId(), companyId: companyB };

const db = {
  collection: () => ({
    find: (q: any) => ({
      toArray: async () =>
        [own, ownLegacy, foreign].filter((s) => q._id.$in.some((id: ObjectId) => id.equals(s._id))),
    }),
  }),
};
const layout = (id: ObjectId, extra = {}) => ({ dbId: String(id), isVirtual: false, ...extra });

describe('assertStockBelongsToCompany', () => {
  it('accepts own stock, including older records with a text companyId', async () => {
    await expect(
      assertStockBelongsToCompany(db, companyA, [layout(own._id), layout(own._id), layout(ownLegacy._id)]),
    ).resolves.toBeUndefined();
  });

  it("refuses the plan if any bar is another company's stock", async () => {
    await expect(
      assertStockBelongsToCompany(db, companyA, [layout(own._id), layout(foreign._id)]),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('refuses real stock when the caller has no company', async () => {
    await expect(assertStockBelongsToCompany(db, null, [layout(own._id)])).rejects.toMatchObject({ status: 403 });
  });

  it('allows virtual bars and stock that no longer exists', async () => {
    await expect(
      assertStockBelongsToCompany(db, companyA, [{ isVirtual: true }, layout(new ObjectId())]),
    ).resolves.toBeUndefined();
  });
});
