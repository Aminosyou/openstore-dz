import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Link2Off, Truck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/form";
import { useI18n } from "@/lib/i18n-context";
import { WILAYAS } from "@/lib/wilayas";
import { saveStoreSettings } from "@/lib/admin";
import { getSupabase } from "@/lib/supabase/client";
import { ecomAvailable, importEcomRates } from "@/lib/server/ecom-actions";

/**
 * Admin > Livraison > the carrier block.
 *
 * Shows which carrier is connected and copies its rate grid into the shop's
 * zones. The origin wilaya and the flat fee stay editable here.
 */
export function CarrierCard({ origin, flatFee }: { origin: string; flatFee: number }) {
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["delivery_zones"] });
    void queryClient.invalidateQueries({ queryKey: ["store_settings"] });
  };

  const ecom = useQuery({
    queryKey: ["ecom_available"] as const,
    queryFn: () => ecomAvailable(),
    staleTime: 3_600_000,
  });

  const saveOrigin = useMutation({
    mutationFn: (value: string) => saveStoreSettings({ guepex_from_wilaya: value || null }),
    onSuccess: invalidate,
    onError: (error: Error) => toast.error(error.message),
  });

  const importRates = useMutation({
    mutationFn: async () => {
      const { data } = await getSupabase().auth.getSession();
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error("Not signed in.");
      return importEcomRates({ data: { accessToken } });
    },
    onSuccess: (result) => {
      invalidate();
      toast.success(t("admin.delivery.importEcomDone", { count: result.updated }));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck size={18} className="text-primary" aria-hidden="true" />
          {t("admin.delivery.carrier")}
        </CardTitle>
        {ecom.data ? (
          <Badge tone="positive">
            <Truck size={12} aria-hidden="true" />
            E-com Delivery
          </Badge>
        ) : (
          <Badge tone="neutral">
            <Link2Off size={12} aria-hidden="true" />
            {t("admin.delivery.notConfigured")}
          </Badge>
        )}
      </CardHeader>
      <CardBody className="flex flex-col gap-4">
        <Field
          label={t("admin.delivery.origin")}
          hint={t("admin.delivery.originHint")}
          className="max-w-md"
        >
          <Select value={origin} onChange={(event) => saveOrigin.mutate(event.target.value)}>
            <option value="">{t("checkout.selectWilaya")}</option>
            {WILAYAS.map((w) => (
              <option key={w.code} value={w.fr}>
                {String(w.code).padStart(2, "0")} — {locale === "ar" ? w.ar : w.fr}
              </option>
            ))}
          </Select>
        </Field>
        <p className="text-xs text-on-surface-muted">
          {t("admin.delivery.flatNote", { fee: flatFee })}
        </p>
        {ecom.data && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={importRates.isPending}
            onClick={() => importRates.mutate()}
          >
            <Download size={15} aria-hidden="true" />
            {importRates.isPending ? t("common.loading") : t("admin.delivery.importEcom")}
          </Button>
        )}
      </CardBody>
    </Card>
  );
}
