import { Loader2 } from "lucide-react";

export function SessionSpinner({ className = "size-5" }: { className?: string }) {
  return <Loader2 className={`animate-spin text-[#0D8BFF] ${className}`} aria-hidden />;
}
