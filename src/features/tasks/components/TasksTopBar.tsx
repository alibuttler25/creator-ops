"use client";

import { Download, LayoutGrid, Plus, Search, Table as TableIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTaskStore, type TaskView } from "@/store/taskStore";
import type { TaskListFilters } from "@/services/taskService";

import { TasksFilters } from "./TasksFilters";
import type { MemberOption } from "../hooks/useTaskQueries";

interface Props {
  members: MemberOption[];
  onCreate: () => void;
  onExport: () => void;
  exporting?: boolean;
}

export function TasksTopBar({ members, onCreate, onExport, exporting }: Props) {
  const view = useTaskStore((s) => s.view);
  const setView = useTaskStore((s) => s.setView);
  const filters = useTaskStore((s) => s.filters);
  const setFilters = useTaskStore((s) => s.setFilters);
  const search = useTaskStore((s) => s.search);
  const setSearch = useTaskStore((s) => s.setSearch);

  const [searchValue, setSearchValue] = useState(search);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchValue);
    }, 300);
    return () => clearTimeout(t);
  }, [searchValue, setSearch]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Search tasks…"
            className="pl-8"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-border bg-muted/30 p-0.5">
            <ViewToggle
              active={view === "table"}
              onClick={() => setView("table" satisfies TaskView)}
              icon={<TableIcon className="h-3.5 w-3.5" />}
              label="Table"
            />
            <ViewToggle
              active={view === "card"}
              onClick={() => setView("card" satisfies TaskView)}
              icon={<LayoutGrid className="h-3.5 w-3.5" />}
              label="Cards"
            />
          </div>

          <Button variant="outline" size="sm" onClick={onExport} disabled={exporting}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export CSV
          </Button>

          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create task
          </Button>
        </div>
      </div>

      <TasksFilters
        filters={filters}
        onChange={(next: TaskListFilters) => setFilters(next)}
        members={members}
      />
    </div>
  );
}

interface ToggleProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}

function ViewToggle({ active, onClick, icon, label }: ToggleProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        "inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors " +
        (active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground")
      }
    >
      {icon}
      {label}
    </button>
  );
}
