import { NavLink } from 'react-router-dom';
import { ClipboardCopy, History, Wifi, WifiOff, Smartphone } from 'lucide-react';
import { useClipboardStore } from '@/store/clipboardStore';

export default function Sidebar() {
  const { wsConnected, deviceName, setDeviceName } = useClipboardStore();

  return (
    <aside className="w-64 bg-white border-r border-stone-200 flex flex-col h-full">
      <div className="p-6 border-b border-stone-100">
        <h1 className="text-xl font-bold text-stone-800 flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-teal-500 to-cyan-600 rounded-lg flex items-center justify-center">
            <ClipboardCopy size={18} className="text-white" />
          </div>
          ClipSync
        </h1>
        <p className="text-xs text-stone-400 mt-1">局域网剪贴板同步</p>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        <NavItem to="/" icon={<ClipboardCopy size={18} />} label="实时同步" />
        <NavItem to="/history" icon={<History size={18} />} label="历史记录" />
      </nav>

      <div className="p-4 border-t border-stone-100 space-y-3">
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
            wsConnected ? 'bg-teal-50 text-teal-700' : 'bg-red-50 text-red-700'
          }`}
        >
          {wsConnected ? (
            <>
              <Wifi size={16} />
              <span>已连接</span>
            </>
          ) : (
            <>
              <WifiOff size={16} />
              <span>连接断开</span>
            </>
          )}
        </div>

        <div className="space-y-1">
          <label className="text-xs text-stone-500 flex items-center gap-1 px-1">
            <Smartphone size={12} /> 设备名称
          </label>
          <input
            type="text"
            value={deviceName}
            onChange={(e) => setDeviceName(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg text-sm border border-stone-200 focus:outline-none focus:ring-1 focus:ring-teal-500"
          />
        </div>
      </div>
    </aside>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
          isActive
            ? 'bg-teal-50 text-teal-700'
            : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
        }`
      }
    >
      {icon}
      {label}
    </NavLink>
  );
}
