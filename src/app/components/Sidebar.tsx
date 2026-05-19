import {
  LayoutDashboard, BookOpen, ClipboardList, Users,
  Award, UserCircle, ChevronRight, Archive, ShieldAlert, UserCog,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  role: string;
}

const MENU_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['trainee', 'manager', 'admin'],
  },
  {
    id: 'courses',
    label: 'Course Catalog',
    icon: BookOpen,
    roles: ['trainee', 'manager', 'admin'],
  },
  {
    id: 'archived-courses',
    label: 'Archived Courses',
    icon: Archive,
    roles: ['admin'],
  },
  {
    id: 'enrollments',
    label: 'My Enrollments',
    icon: ClipboardList,
    roles: ['trainee'],
  },
  {
    id: 'team-enrollments',
    label: 'Team Enrollments',
    icon: Users,
    roles: ['manager'],
  },
  {
    id: 'certifications',
    label: 'Certifications',
    icon: Award,
    roles: ['trainee'],
  },
  {
    id: 'user-management',
    label: 'User Management',
    icon: UserCog,
    roles: ['admin'],
  },
  {
    id: 'audit-log',
    label: 'Audit Log',
    icon: ShieldAlert,
    roles: ['admin'],
  },
  {
    id: 'profile',
    label: 'My Profile',
    icon: UserCircle,
    roles: ['trainee', 'manager', 'admin'],
  },
];

export function Sidebar({ activeTab, onTabChange, role }: SidebarProps) {
  const visibleItems = MENU_ITEMS.filter((item) => item.roles.includes(role));

  const renderButton = (item: typeof MENU_ITEMS[0]) => {
    const Icon     = item.icon;
    const isActive = activeTab === item.id;

    return (
      <button
        key={item.id}
        onClick={() => onTabChange(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`
          w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
          transition-all duration-150 group
          ${isActive
            ? 'bg-[#2596be] text-white shadow-sm'
            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}
        `}
      >
        <Icon
          className={`w-4 h-4 flex-shrink-0 transition-colors ${
            isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600'
          }`}
        />
        <span className="flex-1 text-left">{item.label}</span>
        {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/70" />}
      </button>
    );
  };

  // Split nav items: everything except profile goes in main nav,
  // profile gets a divider above it at the bottom
  const mainItems    = visibleItems.filter((i) => i.id !== 'profile');
  const profileItem  = visibleItems.find((i) => i.id === 'profile');

  return (
    <aside className="w-64 bg-white border-r border-gray-100 flex flex-col flex-shrink-0 overflow-y-auto">
      {/* Role badge */}
      <div className="px-6 pt-5 pb-3 flex-shrink-0">
        <span className="inline-block text-[11px] font-semibold uppercase tracking-widest
                         text-[#2596be] bg-blue-50 px-2 py-1 rounded">
          {role}
        </span>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 px-3 py-1 space-y-0.5">
        {mainItems.map(renderButton)}
      </nav>

      {/* Profile — always pinned at the bottom with a divider */}
      {profileItem && (
        <div className="px-3 py-3 border-t border-gray-100 flex-shrink-0">
          {renderButton(profileItem)}
        </div>
      )}
    </aside>
  );
}