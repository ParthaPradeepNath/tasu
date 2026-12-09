"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import {
  Check,
  ChevronDown,
  CircleDot,
  Flag,
  LoaderCircle as Loader2,
  Minus,
  UserPlus as UserRoundPlus,
  X,
} from "@keyline-icons/react/duotone";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";

import { bulkUpdateTickets } from "@/app/app/actions";
import { GlassBadge } from "@/components/liquid-glass";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Priority, TicketStatus } from "@/generated/prisma/enums";
import { useWebHaptics } from "@/hooks/use-web-haptics";
import type { Role } from "@/lib/permissions";
import {
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_META,
  STATUS_ORDER,
} from "@/lib/status";
import type { TicketListItem } from "@/lib/tickets";
import { cn } from "@/lib/utils";

import { PriorityBars } from "./priority-bars";
import { StatusDot } from "./status-chip";
import { TicketRow } from "./ticket-row";

type BulkChange = {
  status?: TicketStatus;
  priority?: Priority;
  assigneeId?: string | null;
};

const STAFF_STATUS_LABEL: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_ON_USER: "Waiting on requester",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

function statusMessage(status: TicketStatus) {
  if (status === "RESOLVED") return "Marked resolved";
  if (status === "CLOSED") return "Tickets closed";
  return `Moved to ${STATUS_META[status].label.toLowerCase()}`;
}

export function QueueBulkList({
  items,
  role,
  viewerId,
}: {
  items: TicketListItem[];
  role: Role;
  viewerId: string;
}) {
  const router = useRouter();
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [pending, startTransition] = React.useTransition();
  const { triggerHaptic } = useWebHaptics();
  const rowRefs = React.useRef<Array<HTMLAnchorElement | null>>([]);
  const [cursor, setCursor] = React.useState(-1);

  const allSelected = items.length > 0 && selected.size === items.length;
  const someSelected = selected.size > 0 && !allSelected;

  function toggle(id: string) {
    triggerHaptic("light");
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    triggerHaptic("light");
    setSelected(
      allSelected ? new Set() : new Set(items.map((ticket) => ticket.id))
    );
  }

  function apply(payload: BulkChange, message: string) {
    if (selected.size === 0 || pending) return;
    const ids = Array.from(selected);

    startTransition(async () => {
      const result = await bulkUpdateTickets({ ids, ...payload });
      if (result.error) {
        triggerHaptic("error");
        toast.error(result.error);
        return;
      }

      setSelected(new Set());

      if ((result.updated ?? 0) === 0) {
        triggerHaptic("light");
        toast.info("No changes needed", {
          description: "Those tickets already match.",
        });
        return;
      }

      triggerHaptic("success");
      toast.success(message, {
        description: `${result.updated} ${
          result.updated === 1 ? "ticket" : "tickets"
        } updated.`,
      });
      router.refresh();
    });
  }

  function focusRow(index: number) {
    const bounded = Math.max(0, Math.min(items.length - 1, index));
    rowRefs.current[bounded]?.focus();
    setCursor(bounded);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const key = event.key.toLowerCase();

    if (key === "j" || event.key === "ArrowDown") {
      event.preventDefault();
      focusRow(cursor + 1);
    } else if (key === "k" || event.key === "ArrowUp") {
      event.preventDefault();
      focusRow(cursor - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusRow(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusRow(items.length - 1);
    } else if (key === "x" && cursor >= 0 && items[cursor]) {
      event.preventDefault();
      toggle(items[cursor].id);
    }
  }

  return (
    <>
      <div onKeyDown={onKeyDown}>
        <div className="border-separator bg-surface-sunken/40 flex h-9 items-center gap-2 border-b pr-4 pl-3">
          <SelectionCheckbox
            checked={allSelected}
            indeterminate={someSelected}
            onChange={toggleAll}
            label="Select all tickets"
          />
          <span className="text-label-2 text-[11px] font-medium">
            Select all
          </span>
          <span
            className={cn(
              "num text-label-3 min-w-[64px] text-[10.5px]",
              selected.size === 0 && "invisible"
            )}
          >
            {selected.size} of {items.length}
          </span>
          <span className="num text-label-3 ml-auto text-[10.5px]">
            {items.length} {items.length === 1 ? "ticket" : "tickets"}
          </span>
        </div>

        <ul
          role="list"
          aria-label="Ticket queue. Use J and K to move, X to select, Enter to open."
          className="list-enter divide-separator divide-y"
        >
          {items.map((ticket, index) => {
            const checked = selected.has(ticket.id);
            return (
              <li key={ticket.id} className="group/row relative">
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 z-10 flex w-10 items-center justify-center transition-colors duration-100",
                    checked
                      ? "bg-accent-soft"
                      : "group-hover/row:bg-surface-hover"
                  )}
                >
                  <SelectionCheckbox
                    checked={checked}
                    onChange={() => toggle(ticket.id)}
                    label={`Select ${ticket.key}: ${ticket.title}`}
                  />
                </span>
                <TicketRow
                  ticket={ticket}
                  role={role}
                  showRequester
                  selected={checked || cursor === index}
                  rowRef={(element) => {
                    rowRefs.current[index] = element;
                  }}
                  onFocus={() => setCursor(index)}
                  className="pl-10"
                />
              </li>
            );
          })}
        </ul>
      </div>

      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            key="bulk-bar"
            role="region"
            aria-label="Bulk ticket actions"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: 8,
              scale: 0.98,
              transition: { duration: 0.14, ease: [0.25, 0.46, 0.45, 0.94] },
            }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="border-line fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-[620px] items-center gap-1.5 rounded-[14px] border bg-[color-mix(in_srgb,var(--surface-solid)_92%,transparent)] p-1.5 shadow-[var(--shadow-pop)] backdrop-blur-2xl sm:inset-x-0"
          >
            <GlassBadge
              tone="accent"
              width={104}
              height={28}
              speed={0.75}
              className="num text-[11.5px] font-semibold"
            >
              {`${selected.size} selected`}
            </GlassBadge>
            {pending && (
              <Loader2
                className="text-label-3 size-3.5 animate-spin"
                aria-hidden
              />
            )}

            <span className="bg-separator mx-1 hidden h-4 w-px sm:block" />

            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => apply({ assigneeId: viewerId }, "Assigned to you")}
              aria-label="Assign selected tickets to me"
            >
              <UserRoundPlus />
              <span className="hidden sm:inline">Assign to me</span>
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild disabled={pending}>
                <Button variant="ghost" size="sm" aria-label="Change priority">
                  <Flag />
                  <span className="hidden sm:inline">Priority</span>
                  <ChevronDown className="text-label-3 size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-[196px]">
                <DropdownMenuLabel>Set priority</DropdownMenuLabel>
                {PRIORITY_ORDER.map((priority) => (
                  <DropdownMenuItem
                    key={priority}
                    onSelect={() =>
                      apply(
                        { priority },
                        `Priority set to ${PRIORITY_META[priority].label.toLowerCase()}`
                      )
                    }
                  >
                    <PriorityBars priority={priority} className="w-4" />
                    {PRIORITY_META[priority].label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild disabled={pending}>
                <Button variant="ghost" size="sm" aria-label="Change status">
                  <CircleDot />
                  <span className="hidden sm:inline">Status</span>
                  <ChevronDown className="text-label-3 size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center" className="w-[224px]">
                <DropdownMenuLabel>Move selected to</DropdownMenuLabel>
                {STATUS_ORDER.map((status) => (
                  <DropdownMenuItem
                    key={status}
                    onSelect={() => apply({ status }, statusMessage(status))}
                  >
                    <StatusDot status={status} />
                    {STAFF_STATUS_LABEL[status]}
                    {status === "RESOLVED" && (
                      <span className="text-label-3 ml-auto text-[10px]">
                        confirm
                      </span>
                    )}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() => apply({ status: "CLOSED" }, "Tickets closed")}
                >
                  <StatusDot status="CLOSED" />
                  Close tickets
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon-sm"
              disabled={pending}
              onClick={() => setSelected(new Set())}
              aria-label="Clear selection"
              className="text-label-3 ml-auto sm:ml-1"
            >
              <X />
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function SelectionCheckbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label className="relative inline-flex size-[15px] cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        aria-label={label}
        className={cn(
          "focus-ring size-[15px] cursor-pointer appearance-none rounded-[4px] border transition-[background-color,border-color,box-shadow] duration-100",
          checked || indeterminate
            ? "border-accent bg-accent"
            : "border-line bg-surface-solid hover:border-label-3 shadow-[inset_0_1px_1px_rgba(0,0,0,0.05)]"
        )}
      />
      {indeterminate ? (
        <Minus
          className="pointer-events-none absolute size-2.5 text-white"
          strokeWidth={3.5}
        />
      ) : (
        <Check
          className={cn(
            "pointer-events-none absolute size-2.5 text-white transition-opacity duration-100",
            checked ? "opacity-100" : "opacity-0"
          )}
          strokeWidth={3.5}
        />
      )}
    </label>
  );
}
