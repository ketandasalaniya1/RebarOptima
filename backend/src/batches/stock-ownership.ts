import { ObjectId } from 'mongodb';

/**
 * Throws a 403 if a cutting plan uses a stock item owned by another company.
 * Call before writing anything, so a refused batch leaves all stock untouched.
 * Items that no longer exist are ignored here; the batch save already skips them.
 */
export async function assertStockBelongsToCompany(db: any, companyId: any, layouts: any[]): Promise<void> {
  const ids = [...new Set((layouts || []).filter((l) => !l.isVirtual && l.dbId).map((l) => String(l.dbId)))];
  if (ids.length === 0) return;

  const items = await db
    .collection('stockitems')
    .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } })
    .toArray();

  // Compared as strings: older records store companyId as text rather than ObjectId
  if (items.some((item: any) => !companyId || String(item.companyId) !== String(companyId))) {
    const err: any = new Error('This cutting plan uses stock that does not belong to your company');
    err.status = 403;
    err.code = 'STOCK_ACCESS_DENIED';
    throw err;
  }
}
