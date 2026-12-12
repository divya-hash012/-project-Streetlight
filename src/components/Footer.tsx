import { BrandLogo } from './BrandLogo';
import type { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="bg-indigo-950 text-blue-100 border-t border-indigo-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-indigo-900">
          <div className="md:col-span-5 space-y-4">
            <BrandLogo variant="light" />
            <p className="text-sm text-blue-200/80 leading-relaxed max-w-md">
              A civic infrastructure portal enabling residents to report malfunctioning streetlights
              with exact pole numbers and GPS coordinates while helping municipal electrical crews
              prioritize and resolve outages promptly.
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">Citizen Services</h3>
            <ul className="space-y-2 text-sm text-blue-200/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Home Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  About & Safety Impact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('register-complaint')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Register Complaint
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('track-complaint')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Track Complaint
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">Portal Access</h3>
            <ul className="space-y-2 text-sm text-blue-200/80">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Citizen Login
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Create Citizen Account
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('mobile-app')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Mobile Application (PWA)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('help')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Help &amp; User Guide
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin-login')}
                  className="hover:text-violet-300 transition-colors cursor-pointer"
                >
                  Administrator Portal
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-blue-200/70">
          <p>© {new Date().getFullYear()} Smart Streetlight Fault Reporting System. All rights reserved.</p>
          <p className="text-blue-300/60">Municipal Illumination & Public Safety Initiative</p>
        </div>
      </div>
    </footer>
  );
}
