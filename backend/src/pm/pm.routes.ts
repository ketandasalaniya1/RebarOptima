import { Router } from 'express';
import { Db } from 'mongodb';
import { PmService } from './pm.service';
import { seedSampleProjectData } from './pm.seed.service';
import { resolveCompanyId, NO_COMPANY } from '../projects/project-access';
import { PermissionGuard } from '../auth/role-permission';

export function createPmMasterRouter(
  getDb: () => Db | null,
  authMiddleware: any,
  logAudit: ((db: Db, params: any) => Promise<any>) | undefined,
  can: PermissionGuard
): Router {
  const router = Router();
  const pmService = new PmService(getDb);

  // Resolve the caller's company once per request. Accounts without a company are refused,
  // so records can never land in a bucket shared between companies.
  router.use(authMiddleware, async (req: any, res, next) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ message: 'Database unavailable' });
      const companyId = await resolveCompanyId(req, db);
      if (companyId === NO_COMPANY) {
        return res.status(403).json({ message: 'Your account is not linked to a company', code: 'COMPANY_REQUIRED' });
      }
      req.companyId = companyId;
      next();
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  const getCompanyId = (req: any): string => req.companyId;

  // ══════════════════════════════════════════════════════════════════════════════
  // SEED SAMPLE DATA
  // ══════════════════════════════════════════════════════════════════════════════
  router.post('/seed-sample-data', authMiddleware, can('settings'), async (req: any, res) => {
    try {
      const db = getDb();
      if (!db) return res.status(503).json({ message: 'Database unavailable' });

      const companyId = getCompanyId(req);
      const result = await seedSampleProjectData(db, companyId, req.user?.email || 'admin@rebaroptima.com');

      if (logAudit) {
        await logAudit(db, {
          actorId: req.user?.sub,
          actorType: req.user?.accountType || 'user',
          companyId,
          module: 'projectManagement',
          action: 'SEED_SAMPLE_DATA',
          resource: 'pm_projects',
          resourceId: result.projectId,
          description: `Seeded sample project with ${result.taskCount} tasks and full CPM schedule.`
        });
      }

      res.json({
        success: true,
        message: 'Successfully seeded enterprise construction project with tasks, CPM schedule, and DPRs.',
        data: result
      });
    } catch (e: any) {
      console.error('PM seed error:', e);
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // EXECUTIVE KPIS
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/dashboard-kpis', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const kpis = await pmService.getExecutiveKPIs(companyId);
      res.json({ success: true, data: kpis });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // PROJECTS
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const projects = await pmService.getProjects(companyId);
      res.json({ success: true, data: projects });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects', authMiddleware, can('create'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const project = await pmService.createProject(companyId, req.body);
      res.status(201).json({ success: true, data: project });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.get('/projects/:id', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const project = await pmService.getProjectById(companyId, req.params.id);
      if (!project) return res.status(404).json({ message: 'Project not found' });
      res.json({ success: true, data: project });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.put('/projects/:id', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const updated = await pmService.updateProject(companyId, req.params.id, req.body);
      if (!updated) return res.status(404).json({ message: 'Project not found' });
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.post('/projects/:id/lock-baseline', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const updated = await pmService.lockBaseline(companyId, req.params.id, req.user?.email || 'admin');
      res.json({ success: true, message: 'Approved baseline locked successfully', data: updated });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // CALENDAR & WORKING HOURS
  // ══════════════════════════════════════════════════════════════════════════════
  router.put('/projects/:id/calendar', authMiddleware, can('settings'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const updated = await pmService.updateProjectCalendar(companyId, req.params.id, req.body);
      if (!updated) return res.status(404).json({ message: 'Project not found' });
      res.json({ success: true, message: 'Project calendar and working hours updated successfully', data: updated });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // GANTT START DATE RESCHEDULING & PREVIEW
  // ══════════════════════════════════════════════════════════════════════════════
  router.post('/projects/:id/reschedule-start-date/preview', authMiddleware, can('reschedule'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const { newPlannedStart } = req.body;
      if (!newPlannedStart) return res.status(400).json({ message: 'newPlannedStart is required' });

      const preview = await pmService.previewRescheduleProjectStartDate(companyId, req.params.id, newPlannedStart);
      res.json({ success: true, data: preview });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.post('/projects/:id/reschedule-start-date/confirm', authMiddleware, can('reschedule'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const { newPlannedStart } = req.body;
      if (!newPlannedStart) return res.status(400).json({ message: 'newPlannedStart is required' });

      const updated = await pmService.confirmRescheduleProjectStartDate(companyId, req.params.id, newPlannedStart, req.user?.email || 'admin');
      if (!updated) return res.status(404).json({ message: 'Project not found' });
      res.json({ success: true, message: 'Project start date rescheduled successfully', data: updated });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // MANPOWER & WORKFORCE MANAGEMENT
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/manpower', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const list = await pmService.getManpower(companyId, req.params.id);
      res.json({ success: true, data: list });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/manpower', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const item = await pmService.createManpower(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: item });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.put('/projects/:id/manpower/:resourceId', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const item = await pmService.updateManpower(companyId, req.params.resourceId, req.body);
      if (!item) return res.status(404).json({ message: 'Manpower resource not found' });
      res.json({ success: true, data: item });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.delete('/projects/:id/manpower/:resourceId', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const success = await pmService.deleteManpower(companyId, req.params.resourceId);
      res.json({ success });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.get('/projects/:id/manpower-conflicts', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const conflicts = await pmService.getManpowerConflicts(companyId, req.params.id);
      res.json({ success: true, data: conflicts });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // TASKS
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/tasks', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const tasks = await pmService.getTasks(companyId, req.params.id);
      res.json({ success: true, data: tasks });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/tasks', authMiddleware, can('create'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const task = await pmService.createTask(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: task });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.put('/tasks/:id', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const updated = await pmService.updateTask(companyId, req.params.id, req.body);
      if (!updated) return res.status(404).json({ message: 'Task not found' });
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.delete('/tasks/:id', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const success = await pmService.deleteTask(companyId, req.params.id);
      res.json({ success });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // DEPENDENCIES
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/dependencies', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const deps = await pmService.getDependencies(companyId, req.params.id);
      res.json({ success: true, data: deps });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/dependencies', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const dep = await pmService.createDependency(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: dep });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.delete('/dependencies/:id', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const success = await pmService.deleteDependency(companyId, req.params.id);
      res.json({ success });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // DELAY SIMULATION & RESCHEDULING
  // ══════════════════════════════════════════════════════════════════════════════
  router.post('/projects/:id/delay-preview', authMiddleware, can('reschedule'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const { taskId, delayDays } = req.body;
      if (!taskId || !delayDays) {
        return res.status(400).json({ message: 'taskId and delayDays are required' });
      }

      const simulation = await pmService.previewDelaySimulation(companyId, req.params.id, taskId, Number(delayDays));
      res.json({ success: true, data: simulation });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.post('/projects/:id/record-delay', authMiddleware, can('reschedule'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const { taskId, delayDays, category, reason, recoveryAction, delayStartDate } = req.body;
      if (!taskId || !delayDays || !reason) {
        return res.status(400).json({ message: 'taskId, delayDays, and reason are required' });
      }

      const result = await pmService.recordDelayAndReschedule(companyId, req.params.id, {
        taskId,
        delayDays: Number(delayDays),
        category,
        reason,
        delayStartDate,
        recoveryAction,
        recordedBy: req.user?.email || 'User'
      });

      const db = getDb();
      if (db && logAudit) {
        await logAudit(db, {
          actorId: req.user?.sub,
          actorType: req.user?.accountType || 'user',
          companyId,
          module: 'projectManagement',
          action: 'RECORD_DELAY',
          resource: 'pm_delays',
          resourceId: String(result.delayRecord._id),
          description: `Recorded delay of ${delayDays} days on task. Schedule slipped by ${result.simulation.projectDelayDays} days.`
        });
      }

      res.json({ success: true, message: 'Delay recorded and schedule rescheduled', data: result });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.get('/projects/:id/delays', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const delays = await pmService.getDelayRecords(companyId, req.params.id);
      res.json({ success: true, data: delays });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // DAILY PROGRESS REPORTS (DPR)
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/dpr', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const dprs = await pmService.getDprList(companyId, req.params.id);
      res.json({ success: true, data: dprs });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/dpr', authMiddleware, can('progress'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const dpr = await pmService.submitDpr(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: dpr });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  router.put('/dpr/:id/approve', authMiddleware, can('edit'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const approved = await pmService.approveDpr(companyId, req.params.id, req.user?.email || 'Approver');
      if (!approved) return res.status(404).json({ message: 'DPR not found' });
      res.json({ success: true, message: 'DPR approved and task progress updated', data: approved });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // QUALITY INSPECTIONS
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/inspections', authMiddleware, can('view'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const list = await pmService.getInspections(companyId, req.params.id);
      res.json({ success: true, data: list });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/inspections', authMiddleware, can('quality'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const inspection = await pmService.recordInspection(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: inspection });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  // ══════════════════════════════════════════════════════════════════════════════
  // COSTS & BUDGET
  // ══════════════════════════════════════════════════════════════════════════════
  router.get('/projects/:id/costs', authMiddleware, can('cost'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const list = await pmService.getCosts(companyId, req.params.id);
      res.json({ success: true, data: list });
    } catch (e: any) {
      res.status(500).json({ message: e.message });
    }
  });

  router.post('/projects/:id/costs', authMiddleware, can('cost'), async (req: any, res) => {
    try {
      const companyId = getCompanyId(req);
      const cost = await pmService.addCostEntry(companyId, req.params.id, req.body);
      res.status(201).json({ success: true, data: cost });
    } catch (e: any) {
      res.status(400).json({ message: e.message });
    }
  });

  return router;
}
