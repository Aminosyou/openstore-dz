import { Check, Trash2, X } from "lucide-react";
import { StarRating } from "@/components/storefront/star-rating";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n-context";
import { formatRelative } from "@/lib/format";
import type { AdminReview, ReviewProductOption } from "@/lib/admin-reviews";

/** One review in the moderation list, with approve or unpublish, and delete. */
export function ReviewItem({
  review,
  busy,
  productOptions,
  onApprove,
  onAssign,
  onDelete,
}: {
  review: AdminReview;
  busy: boolean;
  productOptions: ReviewProductOption[];
  onApprove: (approved: boolean) => void;
  onAssign: (productId: string | null) => void;
  onDelete: () => void;
}) {
  const { t, locale } = useI18n();
  return (
    <li className="flex flex-col gap-3 rounded-[16px] border border-outline bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-medium">{review.customer_name}</p>
        <StarRating value={review.rating} />
        {review.is_approved ? (
          <Badge tone="positive">{t("admin.reviews.approved")}</Badge>
        ) : (
          <Badge tone="warning">{t("reviews.awaitingModeration")}</Badge>
        )}
        <span className="text-xs text-on-surface-muted">
          {formatRelative(review.created_at, locale)}
        </span>
      </div>

      {review.products && <p className="text-xs text-on-surface-muted">{review.products.name}</p>}

      <p className="whitespace-pre-line text-sm text-on-surface-muted">{review.comment}</p>

      {/* A review with no product reaches no Product snippet, so it can be put
          back on a real product from here. */}
      <label className="flex flex-wrap items-center gap-2 text-xs text-on-surface-muted">
        {t("admin.reviews.product")}
        <Select
          value={review.product_id ?? ""}
          disabled={busy}
          onChange={(event) => onAssign(event.target.value || null)}
          className="max-w-xs"
        >
          <option value="">{t("admin.reviews.noProduct")}</option>
          {productOptions.map((product) => (
            <option key={product.id} value={product.id}>
              {product.name}
            </option>
          ))}
        </Select>
      </label>

      <div className="flex flex-wrap gap-2">
        {review.is_approved ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onApprove(false)}>
            <X size={15} aria-hidden="true" />
            {t("admin.products.unpublish")}
          </Button>
        ) : (
          <Button size="sm" disabled={busy} onClick={() => onApprove(true)}>
            <Check size={15} aria-hidden="true" />
            {t("admin.reviews.approve")}
          </Button>
        )}
        <Button variant="ghost" size="sm" disabled={busy} onClick={onDelete} className="text-error">
          <Trash2 size={15} aria-hidden="true" />
          {t("common.delete")}
        </Button>
      </div>
    </li>
  );
}
