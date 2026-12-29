/**
 * Projects & Tasks records used to be saved under the shared company "default-company".
 * This lists those projects with ownership clues, and moves the ones you name to their company.
 *
 * List only (changes nothing):
 *   node backend/scripts/pm-company-repair.js
 * Preview, then apply, an assignment (repeat --assign for more projects):
 *   node backend/scripts/pm-company-repair.js --assign=<pmProjectId>:<companyId>
 *   node backend/scripts/pm-company-repair.js --assign=<pmProjectId>:<companyId> --apply
 *
 * Only companyId is changed; nothing is deleted. Take a database backup before --apply.
 */
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const OLD = 'default-company';
const CHILDREN = ['pm_tasks', 'pm_dependencies', 'pm_delays', 'pm_dpr', 'pm_inspections', 'pm_costs', 'pm_manpower'];
const apply = process.argv.includes('--apply');
const assignments = process.argv
  .filter((a) => a.startsWith('--assign='))
  .map((a) => a.slice('--assign='.length).split(':'));

async function clues(db, project, usersByEmail) {
  const id = String(project._id);
  const found = new Set();
  const docs = [project];
  const delayIds = [];
  for (const name of CHILDREN) {
    const rows = await db.collection(name).find({ companyId: OLD, projectId: id }).toArray();
    docs.push(...rows);
    if (name === 'pm_delays') delayIds.push(...rows.map((r) => String(r._id)));
  }
  for (const doc of docs) {
    for (const value of Object.values(doc)) {
      const user = typeof value === 'string' && usersByEmail.get(value.toLowerCase());
      if (user && user.companyId) found.add(String(user.companyId));
    }
  }
  // Audit entries looked the company up from the user, so they hold the real one
  const logs = await db.collection('auditlogs')
    .find({ module: 'projectManagement', resourceId: { $in: [id, ...delayIds] } }).toArray();
  logs.forEach((l) => l.companyId && found.add(String(l.companyId)));
  return { found: [...found], records: docs.length - 1 };
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI required');
  if (assignments.some((a) => a.length !== 2 || !a.every((id) => ObjectId.isValid(id)))) {
    throw new Error('Use --assign=<pmProjectId>:<companyId>');
  }
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  try {
    const db = client.db();
    const companies = await db.collection('companies').find({}).toArray();
    const nameOf = (id) => companies.find((c) => String(c._id) === id)?.name || 'unknown company';

    if (assignments.length === 0) {
      const users = await db.collection('users').find({}).project({ email: 1, companyId: 1 }).toArray();
      const usersByEmail = new Map(users.filter((u) => u.email).map((u) => [u.email.toLowerCase(), u]));
      const projects = await db.collection('pm_projects').find({ companyId: OLD }).toArray();
      console.log(`${projects.length} project(s) still under "${OLD}"`);
      for (const p of projects) {
        const { found, records } = await clues(db, p, usersByEmail);
        console.log(`\n${p._id}  "${p.name}"  (${records} linked records)`);
        console.log(found.length ? found.map((id) => `  used by: ${id} ${nameOf(id)}`).join('\n') : '  no clues found');
      }
      console.log('\nCompanies:');
      companies.forEach((c) => console.log(`  ${c._id}  ${c.name}`));
      const loose = await db.collection('pm_manpower').countDocuments({
        companyId: OLD, $or: [{ projectId: null }, { projectId: { $exists: false } }],
      });
      if (loose) console.log(`\n${loose} manpower record(s) have no project and need manual review.`);
      return;
    }

    for (const [projectId, companyId] of assignments) {
      if (!companies.some((c) => String(c._id) === companyId)) throw new Error(`No such company: ${companyId}`);
      const project = await db.collection('pm_projects').findOne({ _id: new ObjectId(projectId) });
      if (!project || ![OLD, companyId].includes(project.companyId)) {
        throw new Error(`Project ${projectId} not found under "${OLD}"`);
      }
      console.log(`${apply ? 'APPLY' : 'PREVIEW'}: "${project.name}" -> ${nameOf(companyId)}`);
      // Children first, project last: a failed run can simply be repeated
      const targets = [
        ...CHILDREN.map((name) => [name, { companyId: OLD, projectId }]),
        ['pm_projects', { companyId: OLD, _id: project._id }],
      ];
      for (const [name, filter] of targets) {
        const count = apply
          ? (await db.collection(name).updateMany(filter, { $set: { companyId } })).modifiedCount
          : await db.collection(name).countDocuments(filter);
        if (count) console.log(`  ${name}: ${count}`);
      }
    }
    if (!apply) console.log('Preview only. Add --apply to save.');
  } finally {
    await client.close();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
