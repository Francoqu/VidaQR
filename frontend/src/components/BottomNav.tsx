import { Clock, Home, QrCode, Settings } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/inicio', label: 'Inicio', Icon: Home },
  { to: '/mi-qr', label: 'Mi QR', Icon: QrCode },
  { to: '/historial', label: 'Historial', Icon: Clock },
  { to: '/ajustes', label: 'Ajustes', Icon: Settings },
] as const;

export function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal"
      className="safe-bottom shrink-0 border-t border-[#EAECF0] bg-white px-2"
    >
      <ul className="grid grid-cols-4">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-1 py-1.5 text-[12px] leading-[15px] font-medium transition-colors duration-150 ${
                  isActive
                    ? 'text-[#D92D20] font-semibold'
                    : 'text-[#475467] hover:text-[#101828]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                  <span>{label}</span>
                  <span
                    aria-hidden="true"
                    className={`h-1 w-1 rounded-full ${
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
  );
}
