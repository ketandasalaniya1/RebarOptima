import React, { useState, useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import {
  Menu,
  X,
  PlusSquare,
  LogOut,
  LayoutDashboard,
  Package,
  ClipboardList,
  BookOpen,
  Settings as SettingsIcon,
  Users,
  Shield,
  ChevronDown,
  History,
  Ruler,
  Building2,
  Boxes,
  Warehouse,
  CalendarRange,
  Wallet,
  FileStack,
  HardHat,
  Home,
  UsersRound,
  UserRound,
  CalendarCheck2,
  FileSpreadsheet,
  MessageSquare,
  Grid3X3,
} from 'lucide-react';
import ThemeToggle from '../ThemeToggle/ThemeToggle';
import ProjectSelector from '../ProjectSelector/ProjectSelector';
import './SideNavbar.css';

/**
 * Partner Admin nav allowlist (frontend UX only — API auth remains authoritative).
 * Intentional product subset: no Site Inventory, CRM, Users, Roles, Settings, Activity Logs.
 * Backend role grants may be broader; do not widen this list without product approval.
 */
const PARTNER_ALLOWED_MODULES = [
  'overview',
  'projects',
  'inventory',
  'ledger',
  'optimizer',
  'history',
  'bbs',
  'casting',
  'drawings',
  'contractors',
  'manpower',
  'attendance',
];

const ATTENDANCE_VIEWS = ['attendance-mark', 'attendance-history', 'attendance-reports'];

const MANPOWER_VIEWS = ['manpower-labour', 'manpower-contractor-labour'];
const DRAWINGS_VIEWS = [
  'drawings',
  'drawings-matrix',
  'drawings-approvals',
  'drawings-transmittals',
  'drawings-activity',
  'drawings-plan-pass',
  'drawings-viewer',
];

const isGroup = (item) => Array.isArray(item.children);

/** Pages without their own menu item light up the item they belong to. */
const isItemActive = (id, view) =>
  view === id ||
  (id === 'inputs' && view === 'results') ||
  (id === 'bbs' && (view || '').startsWith('bbs-'));

export default function SideNavbar({ currentView, onViewChange, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState(() => ({
    manpower: MANPOWER_VIEWS.includes(currentView),
    attendance: ATTENDANCE_VIEWS.includes(currentView),
    drawings: DRAWINGS_VIEWS.includes(currentView),
  }));
  const user = useSelector((state) => state.auth.user);
  const permissions = useSelector((state) => state.permissions.modules);
  const menuRef = useRef(null);
  const openBtnRef = useRef(null);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    setOpenGroups((prev) => {
      const next = { ...prev };
      if (MANPOWER_VIEWS.includes(currentView)) next.manpower = true;
      if (ATTENDANCE_VIEWS.includes(currentView)) next.attendance = true;
      if (DRAWINGS_VIEWS.includes(currentView)) next.drawings = true;
      return next;
    });
  }, [currentView]);

  // Phone drawer: focus moves in when it opens and back out when it closes
  useEffect(() => {
    if (!isOpen) return undefined;
    const openBtn = openBtnRef.current;
    closeBtnRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      openBtn?.focus();
    };
  }, [isOpen]);

  // Keep the current page visible when the list is taller than the screen
  useEffect(() => {
    const menu = menuRef.current;
    const current = menu?.querySelector('[aria-current="page"]');
    if (!current) return;
    const box = menu.getBoundingClientRect();
    const row = current.getBoundingClientRect();
    if (row.top < box.top) menu.scrollTop -= box.top - row.top;
    else if (row.bottom > box.bottom) menu.scrollTop += row.bottom - box.bottom;
  }, [currentView, permissions]);

  const checkPermission = (moduleKey) => {
    if (!moduleKey) return true;
    const roleUpper = (user?.role || '').toUpperCase();
    if (roleUpper === 'ADMIN' || roleUpper === 'OWNER' || user?.accountType === 'developer') {
      return true;
    }
    if (roleUpper === 'PROJECT_PARTNER_ADMIN' || roleUpper === 'PROJECT PARTNER ADMIN') {
      return PARTNER_ALLOWED_MODULES.includes(moduleKey);
    }
    if (!permissions || Object.keys(permissions).length === 0) {
      return true;
    }
    return permissions[moduleKey] !== false;
  };

  const MENU_SECTIONS = [
    {
      id: 'main',
      items: [
        {
          id: 'overview',
          label: 'Overview',
          icon: <LayoutDashboard size={18} />,
        },
        {
          id: 'projects',
          label: 'Projects',
          icon: <Building2 size={18} />,
          moduleKey: 'projects',
        },
        {
          id: 'project-management',
          label: 'Projects & Tasks',
          icon: <CalendarRange size={18} />,
          moduleKey: 'projectManagement',
        },
        {
          id: 'chat',
          label: 'Project Chat',
          icon: <MessageSquare size={18} />,
          moduleKey: 'chat',
        },
      ],
    },
    {
      id: 'steel',
      label: 'Steel',
      items: [
        {
          id: 'inventory',
          label: 'Inventory',
          icon: <Package size={18} />,
          moduleKey: 'inventory',
        },
        {
          id: 'ledger',
          label: 'Ledger & Procurement',
          icon: <BookOpen size={18} />,
          moduleKey: 'ledger',
        },
        {
          id: 'inputs',
          label: 'Run Optimizer',
          icon: <PlusSquare size={18} />,
          moduleKey: 'optimizer',
        },
        {
          id: 'history',
          label: 'Batch History',
          icon: <ClipboardList size={18} />,
          moduleKey: 'history',
        },
        {
          id: 'bbs',
          label: 'BBS',
          icon: <Ruler size={18} />,
          moduleKey: 'bbs',
        },
      ],
    },
    {
      id: 'site',
      label: 'Site',
      items: [
        {
          id: 'casting',
          label: 'Casting Management',
          icon: <Boxes size={18} />,
          moduleKey: 'casting',
        },
        {
          id: 'general-inventory',
          label: 'Site Inventory',
          icon: <Warehouse size={18} />,
          moduleKey: 'generalInventory',
        },
        {
          id: 'drawings',
          label: 'Drawings',
          icon: <FileStack size={18} />,
          moduleKey: 'drawings',
          children: [
            {
              id: 'drawings',
              label: 'All Drawings',
              icon: <FileStack size={18} />,
              moduleKey: 'drawings',
            },
            {
              id: 'drawings-matrix',
              label: 'Drawing Matrix',
              icon: <Grid3X3 size={18} />,
              moduleKey: 'drawings',
            },
            {
              id: 'drawings-approvals',
              label: 'Approvals',
              icon: <Shield size={18} />,
              moduleKey: 'drawings',
            },
            {
              id: 'drawings-transmittals',
              label: 'Transmittals',
              icon: <ClipboardList size={18} />,
              moduleKey: 'drawings',
            },
            {
              id: 'drawings-activity',
              label: 'Activity Logs',
              icon: <History size={18} />,
              moduleKey: 'drawings',
            },
          ],
        },
      ],
    },
    {
      id: 'people',
      label: 'People',
      items: [
        {
          id: 'contractors',
          label: 'Contractors',
          icon: <HardHat size={18} />,
          moduleKey: 'contractors',
        },
        {
          id: 'manpower',
          label: 'Manpower',
          icon: <UsersRound size={18} />,
          moduleKey: 'manpower',
          children: [
            {
              id: 'manpower-labour',
              label: 'Labour',
              icon: <UserRound size={18} />,
              moduleKey: 'manpower',
            },
            {
              id: 'manpower-contractor-labour',
              label: 'Contractor Labour',
              icon: <HardHat size={18} />,
              moduleKey: 'manpower',
            },
          ],
        },
        {
          id: 'attendance',
          label: 'Attendance',
          icon: <CalendarCheck2 size={18} />,
          moduleKey: 'attendance',
          children: [
            {
              id: 'attendance-mark',
              label: 'Mark Attendance',
              icon: <CalendarCheck2 size={18} />,
              moduleKey: 'attendance',
            },
            {
              id: 'attendance-history',
              label: 'History',
              icon: <History size={18} />,
              moduleKey: 'attendance',
            },
            {
              id: 'attendance-reports',
              label: 'Reports',
              icon: <ClipboardList size={18} />,
              moduleKey: 'attendance',
            },
          ],
        },
      ],
    },
    {
      id: 'business',
      label: 'Business',
      items: [
        {
          id: 'crm',
          label: 'Real Estate CRM',
          icon: <Home size={18} />,
          moduleKey: 'crm',
        },
        {
          id: 'petty-cash',
          label: 'Petty Cash',
          icon: <Wallet size={18} />,
          moduleKey: 'pettyCash',
        },
        {
          id: 'reports',
          label: 'Reports',
          icon: <FileSpreadsheet size={18} />,
          moduleKey: 'reports',
        },
      ],
    },
    {
      id: 'admin',
      label: 'Admin',
      items: [
        {
          id: 'users',
          label: 'User Management',
          icon: <Users size={18} />,
          moduleKey: 'users',
        },
        {
          id: 'roles',
          label: 'Roles & Permissions',
          icon: <Shield size={18} />,
          moduleKey: 'roles',
        },
        {
          id: 'activity-logs',
          label: 'Activity Logs',
          icon: <History size={18} />,
          moduleKey: 'activityLogs',
        },
        {
          id: 'settings',
          label: 'Settings',
          icon: <SettingsIcon size={18} />,
          moduleKey: 'settings',
        },
      ],
    },
  ];

  // A heading is hidden when the person can't open any page under it
  const menuSections = MENU_SECTIONS.map((section) => ({
    ...section,
    items: section.items
      .filter((item) => checkPermission(item.moduleKey))
      .map((item) =>
        isGroup(item)
          ? { ...item, children: item.children.filter((child) => checkPermission(child.moduleKey)) }
          : item,
      )
      .filter((item) => !isGroup(item) || item.children.length > 0),
  })).filter((section) => section.items.length > 0);

  const initials = user
    ? ((user.firstName?.[0] || '') + (user.lastName?.[0] || '')).toUpperCase()
    : 'U';

  const goTo = (view) => {
    onViewChange(view);
    setIsOpen(false);
  };

  const renderItem = (item, sub = false) => {
    const active = isItemActive(item.id, currentView);
    return (
      <button
        type="button"
        key={item.id}
        className={`sidenav-item${sub ? ' sidenav-subitem' : ''}${active ? ' active' : ''}`}
        onClick={() => goTo(item.id)}
        aria-current={active ? 'page' : undefined}
      >
        <span className="sidenav-icon">{item.icon}</span>
        <span className="sidenav-label">{item.label}</span>
      </button>
    );
  };

  const renderGroup = (item) => {
    const open = !!openGroups[item.id];
    const containsCurrent =
      item.children.some((child) => currentView === child.id) ||
      (item.id === 'drawings' && DRAWINGS_VIEWS.includes(currentView));

    return (
      <div key={item.id} className="sidenav-group-container">
        <button
          type="button"
          className={`sidenav-item${containsCurrent && !open ? ' active' : ''}`}
          onClick={() => setOpenGroups((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
          aria-expanded={open}
        >
          <span className="sidenav-icon">{item.icon}</span>
          <span className="sidenav-label">{item.label}</span>
          <ChevronDown size={16} className={`sidenav-chevron${open ? ' open' : ''}`} />
        </button>
        {open && (
          <div className="sidenav-submenu">
            {item.children.map((child) => renderItem(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="mobile-header">
        <button
          type="button"
          ref={openBtnRef}
          className="menu-toggle-btn"
          onClick={() => setIsOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={isOpen}
        >
          <Menu size={18} />
        </button>
        <div className="mobile-logo-wrapper brand-logo-text">
          <span className="brand-rebar">Rebar</span>
          <span className="brand-optima">Optima</span>
        </div>
        <ThemeToggle />
      </div>

      <div className={`sidenav ${isOpen ? 'open' : ''}`}>
        <button
          type="button"
          ref={closeBtnRef}
          className="sidenav-close-btn"
          onClick={() => setIsOpen(false)}
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>

        <div className="sidenav-logo-container">
          <div className="brand-logo-text">
            <span className="brand-rebar">Rebar</span>
            <span className="brand-optima">Optima</span>
          </div>
        </div>

        <ProjectSelector />

        <nav className="sidenav-menu" aria-label="Main navigation" ref={menuRef}>
          {menuSections.map((section) => (
            <div
              key={section.id}
              className="sidenav-section"
              role="group"
              aria-labelledby={section.label ? `sidenav-${section.id}` : undefined}
            >
              {section.label && (
                <p id={`sidenav-${section.id}`} className="sidenav-heading">
                  {section.label}
                </p>
              )}
              {section.items.map((item) => (isGroup(item) ? renderGroup(item) : renderItem(item)))}
            </div>
          ))}
        </nav>

        <div className="sidenav-footer">
          <div className="theme-toggle-row">
            <span className="sidenav-footer-lbl">Theme</span>
            <ThemeToggle />
          </div>

          {user && (
            <button
              type="button"
              className={`user-profile-badge ${currentView === 'profile' ? 'active' : ''}`}
              onClick={() => goTo('profile')}
              title="View and edit profile"
              aria-current={currentView === 'profile' ? 'page' : undefined}
            >
              {user.avatar ? (
                <img src={user.avatar} alt="" className="profile-avatar-img" />
              ) : (
                <div className="profile-initials">{initials}</div>
              )}
              <div className="profile-details">
                <div className="profile-name">
                  {user.firstName} {user.lastName}
                </div>
                <div className="profile-role-company">
                  <span className="profile-role">{user.role}</span>
                  <span className="profile-divider">•</span>
                  <span
                    className="profile-company"
                    title={`${user.companyName || 'Standard Firm'}${user.projectName ? ` (${user.projectName})` : ''}`}
                  >
                    {user.companyName || 'Standard Firm'}
                    {user.projectName ? ` • ${user.projectName}` : ''}
                  </span>
                </div>
              </div>
            </button>
          )}

          {onLogout && (
            <button
              type="button"
              className="sidenav-item logout-btn"
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
            >
              <span className="sidenav-icon">
                <LogOut size={18} />
              </span>
              <span className="sidenav-label">Logout</span>
            </button>
          )}
        </div>
      </div>

      {isOpen && (
        <div
          className="sidenav-backdrop"
          onClick={() => setIsOpen(false)}
          role="presentation"
          aria-hidden="true"
        />
      )}
    </>
  );
}
