import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function ApplicationLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex bg-page">
      {/* Desktop sidebar */}
      <div className="hidden lg:block w-[245px] flex-shrink-0 fixed inset-y-0 left-0 z-20 border-r border-border bg-white">
        <Sidebar />
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-ink/30"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[245px] bg-white z-50 border-r border-border">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:ml-[245px] flex flex-col min-w-0">
        <Header onOpenSidebar={() => setMobileOpen(true)} />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
