"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { isAuthenticated } from "@/app/utils/auth";

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  children,
  activeNavId = "main-categories",
  onSelectNav,
}) => {
  const router = useRouter();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const verifyAuth = () => {
      if (!isAuthenticated()) {
        router.replace("/login?expired=daily");
      }
    };

    verifyAuth();

    // Check whenever the admin returns to the tab or focuses the window (e.g. next day)
    const handleVisibilityOrFocus = () => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        verifyAuth();
      }
    };

    window.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    // Periodic check every 60 seconds to detect midnight rollover automatically
    const timer = setInterval(verifyAuth, 60000);

    return () => {
      window.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      clearInterval(timer);
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F5F7F6] flex flex-col font-sans">
      {/* Fixed Sidebar */}
      <Sidebar
        activeId={activeNavId}
        onSelectNav={onSelectNav}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Layout Wrapper (margin-left on desktop for 240px sidebar) */}
      <div className="flex-1 flex flex-col md:pl-[240px] transition-all duration-300">
        {/* Top Header */}
        <Header
          onToggleMobileSidebar={() =>
            setIsMobileSidebarOpen(!isMobileSidebarOpen)
          }
        />

        {/* Main Content Container */}
        <main className="flex-1 p-6 md:p-8">{children}</main>
      </div>
    </div>
  );
};

export default DashboardLayout;