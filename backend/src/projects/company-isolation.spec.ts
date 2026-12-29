import express from 'express';
import request from 'supertest';
import { ObjectId } from 'mongodb';
import { resolveCompanyId, NO_COMPANY } from './project-access';
import { createPmMasterRouter } from '../pm/pm.routes';

const companyA = new ObjectId();
const companyB = new ObjectId();
const userA = { _id: new ObjectId(), companyId: companyA };
const userB = { _id: new ObjectId(), companyId: companyB };
const orphan = { _id: new ObjectId() };

const same = (a: any, b: any) => String(a) === String(b);
const matches = (doc: any, query: any): boolean =>
  Object.entries(query).every(([key, value]) =>
    key === '$or' ? (value as any[]).some((q) => matches(doc, q)) : same(doc[key], value),
  );

function fakeDb() {
  const store: Record<string, any[]> = { users: [userA, userB, orphan] };
  return {
    store,
    collection(name: string) {
      const rows = (store[name] = store[name] || []);
      return {
        findOne: async (q: any) => rows.find((d) => matches(d, q)) || null,
        find: (q: any) => {
          const cursor = { sort: () => cursor, toArray: async () => rows.filter((d) => matches(d, q)) };
          return cursor;
        },
        insertOne: async (doc: any) => {
          const saved = { _id: new ObjectId(), ...doc };
          rows.push(saved);
          return { insertedId: saved._id };
        },
        updateOne: async (q: any, update: any) => {
          const row = rows.find((d) => matches(d, q));
          if (row) Object.assign(row, update.$set);
          return { modifiedCount: row ? 1 : 0 };
        },
      };
    },
  };
}

describe('resolveCompanyId', () => {
  it('uses the user record and ignores a spoofed x-company-id header', async () => {
    const req = { user: { sub: String(userA._id) }, headers: { 'x-company-id': String(companyB) } };
    expect(await resolveCompanyId(req, fakeDb())).toBe(String(companyA));
  });

  it('does not accept the header for a user without a company', async () => {
    const req = { user: { sub: String(orphan._id) }, headers: { 'x-company-id': String(companyB) } };
    expect(await resolveCompanyId(req, fakeDb())).toBe(NO_COMPANY);
  });

  it('surfaces database errors instead of falling back to a shared company', async () => {
    const db = { collection: () => ({ findOne: async () => { throw new Error('db down'); } }) };
    await expect(resolveCompanyId({ user: { sub: String(userA._id) } }, db)).rejects.toThrow('db down');
  });
});

describe('Projects & Tasks company isolation', () => {
  const setup = () => {
    const db = fakeDb();
    const app = express();
    app.use(express.json());
    // Same shape as the real login token: no companyId in it
    const auth = (req: any, _res: any, next: any) => {
      req.user = { sub: req.headers['x-test-user'], accountType: 'user' };
      next();
    };
    const allowAll = Object.assign(() => (_req: any, _res: any, next: any) => next(), { has: async () => true });
    app.use('/api/pm', createPmMasterRouter(() => db as any, auth, undefined, allowAll));
    return { db, app };
  };

  it("does not show one company's projects to another", async () => {
    const { db, app } = setup();
    const created = await request(app)
      .post('/api/pm/projects').set('x-test-user', String(userA._id)).send({ name: 'Tower A' });
    expect(created.status).toBeLessThan(300);
    expect(db.store.pm_projects[0].companyId).toBe(String(companyA));

    const a = await request(app).get('/api/pm/projects').set('x-test-user', String(userA._id));
    const b = await request(app).get('/api/pm/projects').set('x-test-user', String(userB._id));
    expect(a.body.data).toHaveLength(1);
    expect(b.body.data).toHaveLength(0);
  });

  it('refuses accounts that have no company', async () => {
    const res = await request(setup().app).get('/api/pm/projects').set('x-test-user', String(orphan._id));
    expect(res.status).toBe(403);
  });

  it("an inspection cannot change another company's task", async () => {
    const { db, app } = setup();
    const task = { _id: new ObjectId(), companyId: String(companyA), status: 'IN_PROGRESS' };
    db.store.pm_tasks = [task];
    await request(app).post('/api/pm/projects/p1/inspections').set('x-test-user', String(userB._id))
      .send({ taskId: String(task._id), outcome: 'FAILED' });
    expect(task.status).toBe('IN_PROGRESS');
  });
});
