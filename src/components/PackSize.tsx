import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { actions, useStore } from "@/lib/app-store";
import { useLanguage } from "@/lib/language";

const MAX_GRAMS = 5000;

/** The user's own package size for one product. */
export function PackSizeForm({ product, onDone }: { product: string; onDone: () => void }) {
  const { t } = useLanguage();
  const id = useId();
  const own = useStore((s) => s.packSizes[product]);
  const [text, setText] = useState(own ? String(own) : "");
  const [error, setError] = useState(false);
  const save = (event: FormEvent) => {
    event.preventDefault();
    const grams = Number(text.replace(",", "."));
    if (!(grams >= 1 && grams <= MAX_GRAMS)) return setError(true);
    actions.setPackSize(product, Math.round(grams));
    onDone();
  };
  return (
    <form onSubmit={save} noValidate>
      <label htmlFor={id} className="font-semibold">
        {t("Ile gramów ma opakowanie, które kupujesz?")}
      </label>
      <div className="mt-2 flex gap-2">
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(false);
          }}
          aria-invalid={error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1"
        />
        <Button type="submit">{t("Zapisz")}</Button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-2 text-sm text-danger">
          {t("Wpisz liczbę od 1 do 5000.")}
        </p>
      )}
      {own && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="mt-1 px-0"
          onClick={() => {
            actions.setPackSize(product, null);
            onDone();
          }}
        >
          {t("Usuń moją wielkość")}
        </Button>
      )}
    </form>
  );
}

export function PackSizeDialog({
  product,
  onClose,
}: {
  product: { key: string; name: string } | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {product && (
          <>
            <DialogHeader>
              <DialogTitle>{product.name}</DialogTitle>
              <DialogDescription>
                {t("Dzięki temu policzymy, ile zostanie. Przepisy się nie zmienią.")}
              </DialogDescription>
            </DialogHeader>
            <PackSizeForm product={product.key} onDone={onClose} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
