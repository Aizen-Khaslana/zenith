import { cn } from "@/lib/utils";

// Select bawaan browser bergaya sama dengan Input (komponen ui/input):
// mudah dipakai di layar sentuh dan tanpa dependency tambahan.
const SELECT_CLASS =
  "border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:bg-input/50 h-10 w-full min-w-0 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3 aria-invalid:ring-3 disabled:cursor-not-allowed disabled:opacity-50";

export function NativeSelect({
  className,
  ...props
}: React.ComponentProps<"select">) {
  return <select className={cn(SELECT_CLASS, className)} {...props} />;
}
