"use client";
import { useRouter } from "next/navigation";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ElementType } from "react";
type SwitchGroup = {
  title?: string;
  items: { label: string; href: string; icon: ElementType }[];
};
export default function ToolSwitcher({
  onClose,
  groups,
}: {
  onClose: () => void;
  groups: SwitchGroup[];
}) {
  const router = useRouter();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-lg"
        showCloseButton={false}
      >
        <DialogTitle className="sr-only">Find a tool</DialogTitle>
        <Command label="Find a tool">
          <CommandInput autoFocus placeholder="Find a tool…" />
          <CommandList>
            <CommandEmpty>No matching tools.</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup
                key={group.title || "Workspace"}
                heading={group.title || "Workspace"}
              >
                {group.items.map(({ icon: Icon, href, label }) => (
                  <CommandItem
                    key={href}
                    value={label + " " + (group.title || "")}
                    onSelect={() => {
                      onClose();
                      if (href.startsWith("/#"))
                        window.location.assign(href);
                      else router.push(href);
                    }}
                  >
                    <Icon />
                    {label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
