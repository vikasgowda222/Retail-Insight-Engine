import React from "react";

export function NeoCard({
  children,
  className = "",
  noPadding = false,
}: {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <div className={`neo-card flex flex-col ${noPadding ? "" : "p-4"} ${className}`}>
      {children}
    </div>
  );
}

export function NeoCardHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4 border-b-2 border-black pb-2">
      <h3 className="text-lg font-bold uppercase tracking-tight">{title}</h3>
      {action && <div>{action}</div>}
    </div>
  );
}
