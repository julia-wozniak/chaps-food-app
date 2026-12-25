import { useEffect } from "react";
import { useAuthState } from "@/lib/auth-state";
import { useLanguage } from "@/lib/language";
import { hideToast, useToast } from "@/lib/toast";

export function Toaster() {
  const { t } = useLanguage();
  const { userId } = useAuthState();
  const toast = useToast();
  // An undo belongs to the account it was offered to.
  useEffect(hideToast, [userId]);
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center lg:bottom-6 lg:left-60"
    >
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-auto flex min-h-12 max-w-md items-center gap-2 rounded-lg bg-foreground py-1 pl-4 pr-2 text-sm text-background shadow-lg"
        >
          <span className="py-2 pr-2">{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                hideToast();
              }}
              className="min-h-11 rounded-md px-3 font-bold text-highlight focus-visible:outline-highlight"
            >
              {t("Cofnij")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
