import React from "react";
import { Sidebar } from "./Sidebar";

export function Layout({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <div className="min-h-screen bg-[#F5F5F0] flex">
      <Sidebar />
      <div className="flex-1 ml-[240px] flex flex-col h-screen overflow-hidden">
        <header className="h-16 border-b-2 border-black bg-white flex items-center justify-between px-8 shrink-0">
          <h1 className="text-xl font-bold uppercase tracking-tight">{title}</h1>
          <div className="text-xs font-mono font-bold bg-black text-white px-2 py-1 border-2 border-black">
            LATEST_SYNC: {new Date().toLocaleTimeString()}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
