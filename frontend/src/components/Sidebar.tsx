import { Clock, Home, QrCode, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Logo } from './Logo';

const NAV_ITEMS = [
  { to: '/inicio', label: 'Inicio', Icon: Home },
  { to: '/mi-qr', label: 'Mi QR', Icon: QrCode },
  { to: '/historial', label: 'Historial', Icon: Clock },
  { to: '/ajustes', label: 'Ajustes', Icon: Settings },
] as const;

export function Sidebar() {
  return (
    <aside
      aria-label="Barra lateral principal"
      className="hidden lg:flex lg:w-[240px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#EAECF0] lg:bg-white lg:p-5"
    >
      <div>
        <div className="flex items-center gap-2.5 pb-6 border-b border-[#EAECF0]">
          <Logo size={28} />
          <span className="text-[18px] font-bold tracking-tight text-[#101828]">
            VidaQR
          </span>
        </div>

        <nav aria-label="Menú lateral" className="mt-5">
          <ul className="space-y-1.5">
            {NAV_ITEMS.map(({ to, label, Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center justify-between rounded-[12px] px-3 py-2.5 text-[15px] transition-colors duration-150 ${
                      isActive
                        ? 'bg-[#FEF3F2] font-semibold text-[#D92D20]'
                        : 'font-medium text-[#475467] hover:bg-[#F9FAFB] hover:text-[#101828]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-3">
                        <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
                        <span>{label}</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-[#D92D20]' : 'bg-transparent'
                        }`}
                      />
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>

    </aside>
  );
}
