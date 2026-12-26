import { AlertCircle, Inbox, RefreshCw } from "lucide-react";

export function LoadingState({ label = "Loading data…" }: { label?: string }) {
  return (
    <div className="card p-8 flex flex-col items-center justify-center gap-3 text-[#6E6A61]">
      <div className="w-7 h-7 rounded-full border-2 border-[#E8E2D8] border-t-[#1C1B18] animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card p-8 border-[#F2C7BC] bg-[#FFF8F6] flex flex-col items-center text-center gap-3">
      <AlertCircle className="w-6 h-6 text-[#9A3C26]" />
      <div>
        <h3 className="font-semibold text-[#1C1B18]">Could not load data</h3>
        <p className="text-sm text-[#6E6A61] mt-1">{message}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1B18] text-white text-sm font-medium hover:bg-[#33312C] transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="card p-10 flex flex-col items-center text-center gap-2 text-[#6E6A61]">
      <Inbox className="w-7 h-7 opacity-60" />
      <h3 className="font-semibold text-[#1C1B18]">{title}</h3>
      <p className="text-sm">{detail}</p>
    </div>
  );
}
