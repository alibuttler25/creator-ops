"use client";

import { Check, ChevronsUpDown, UserX } from "lucide-react";
import { useState } from "react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

import { initials } from "../format";
import type { MemberOption } from "../hooks/useTaskQueries";

interface Props {
  value: string | null;
  onChange: (value: string | null) => void;
  members: MemberOption[];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  allowUnassigned?: boolean;
}

export function AssigneePicker({
  value,
  onChange,
  members,
  disabled,
  placeholder = "Assign to…",
  className,
  allowUnassigned = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const selected = members.find((m) => m.id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("w-full justify-between font-normal", className)}
        >
          {selected ? (
            <span className="flex items-center gap-2 truncate">
              <Avatar className="h-5 w-5">
                <AvatarImage src={selected.avatar_url ?? undefined} alt="" />
                <AvatarFallback className="text-[10px]">
                  {initials(selected.full_name)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate">{selected.full_name}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search members…" />
          <CommandList>
            <CommandEmpty>No members found.</CommandEmpty>
            {allowUnassigned ? (
              <CommandGroup>
                <CommandItem
                  value="__unassigned"
                  onSelect={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                >
                  <UserX className="mr-2 h-4 w-4" />
                  Unassigned
                  <Check
                    className={cn("ml-auto h-4 w-4", value === null ? "opacity-100" : "opacity-0")}
                  />
                </CommandItem>
              </CommandGroup>
            ) : null}
            <CommandSeparator />
            <CommandGroup>
              {members.map((m) => (
                <CommandItem
                  key={m.id}
                  value={`${m.full_name} ${m.email}`}
                  onSelect={() => {
                    onChange(m.id);
                    setOpen(false);
                  }}
                >
                  <Avatar className="mr-2 h-5 w-5">
                    <AvatarImage src={m.avatar_url ?? undefined} alt="" />
                    <AvatarFallback className="text-[10px]">{initials(m.full_name)}</AvatarFallback>
                  </Avatar>
                  <span className="flex flex-col">
                    <span className="text-sm">{m.full_name}</span>
                    <span className="text-xs text-muted-foreground">{m.email}</span>
                  </span>
                  <Check
                    className={cn("ml-auto h-4 w-4", value === m.id ? "opacity-100" : "opacity-0")}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
