import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/src/ui/Text";

import { api } from "@/src/api/client";
import { AdminShell, Panel, adminStyles } from "@/src/components/AdminShell";
import { AppButton } from "@/src/components/AppButton";
import { PickerField } from "@/src/components/PickerField";
import { EMPTY_PRICE, PriceFields, PriceForm, priceBody, today } from "@/src/components/PriceForm";
import { useToast } from "@/src/components/Toast";
import { colors, fonts, radius, spacing } from "@/src/theme/tokens";

type Row = {
  id: string;
  market_name: string | null;
  state: string | null;
  observed_on: string | null;
  modal_price: number | null;
  min_price: number | null;
  max_price: number | null;
  arrivals: number | null;
  arrivals_unit: string | null;
  grade: string | null;
  validation_status: string;
  edited_by_admin: boolean;
  original: Record<string, unknown> | null;
  source_text: string | null;
};

const MEASURE: Record<string, string> = { bags: "sacks", quintal: "qtl", ton: "tonnes" };

const rupees = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function AdminPrices() {
  const toast = useToast();
  const [commodities, setCommodities] = useState<{ id: string; name: string }[]>([]);
  const [commodity, setCommodity] = useState("");
  const [mandi, setMandi] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState<PriceFields>(EMPTY_PRICE);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ commodities: { id: string; name: string }[] }>("/reference/commodities")
      .then((r) => setCommodities(r.commodities))
      .catch(() => setCommodities([]));
  }, []);

  const commodityId = commodities.find((c) => c.name === commodity)?.id;

  const load = useCallback(
    async (p: number) => {
      if (!commodityId) return;
      const params = new URLSearchParams({ commodity_id: commodityId, page: String(p), page_size: "20" });
      if (mandi.trim()) params.append("market_name", mandi.trim());
      try {
        const body = await api<{ items: Row[]; total: number }>(`/admin/prices?${params.toString()}`, { auth: true });
        setRows(body.items);
        setTotal(body.total);
      } catch {
        toast.show("Could not load those prices", "error");
      }
    },
    [commodityId, mandi], // eslint-disable-line react-hooks/exhaustive-deps
  );

  useEffect(() => {
    setRows(null);
    setPage(1);
    load(1);
  }, [load]);

  const startEdit = (row: Row) => {
    setAdding(false);
    setEditing(row);
    setForm({
      market_name: row.market_name ?? "",
      state: row.state ?? "",
      observed_on: row.observed_on ?? "",
      modal_price: row.modal_price?.toString() ?? "",
      min_price: row.min_price?.toString() ?? "",
      max_price: row.max_price?.toString() ?? "",
      arrivals: row.arrivals?.toString() ?? "",
      arrivals_unit: row.arrivals_unit ?? "bags",
      note: "",
    });
  };

  const startAdd = () => {
    setEditing(null);
    setAdding(true);
    setForm({ ...EMPTY_PRICE, observed_on: today(), market_name: mandi.trim() });
  };

  const save = async () => {
    setBusy(true);
    try {
      if (editing) {
        await api(`/admin/prices/${editing.id}`, { method: "PATCH", auth: true, body: priceBody(form) });
        toast.show("Price corrected — traders see the new figure", "success");
      } else {
        if (!commodityId) {
          toast.show("Choose a commodity first", "error");
          return;
        }
        const result = await api<{ corrected_existing: boolean }>("/admin/prices", {
          method: "POST",
          auth: true,
          body: { commodity_id: commodityId, ...priceBody(form) },
        });
        toast.show(
          result.corrected_existing ? "That mandi already had today's price — corrected it" : "Price added",
          "success",
        );
      }
      setEditing(null);
      setAdding(false);
      load(page);
    } catch (e: any) {
      toast.show(e?.message ?? "Could not save that price", "error");
    } finally {
      setBusy(false);
    }
  };

  const pages = Math.max(1, Math.ceil(total / 20));

  return (
    <AdminShell
      testID="admin-prices"
      title="Fix or add a price"
      subtitle="Your figure replaces the price you corrected"
      actions={commodityId ? <AppButton testID="price-add" label="Add a price" leadingIcon="plus" onPress={startAdd} /> : undefined}
    >
      <Panel testID="price-filter" title="Which prices">
        <PickerField
          label="Commodity"
          placeholder="Choose a commodity"
          value={commodity}
          options={commodities.map((c) => c.name)}
          onSelect={setCommodity}
          searchPlaceholder="Search commodities"
          testID="price-commodity"
        />
        <PickerField
          label="Mandi (optional)"
          placeholder="Every mandi"
          value={mandi}
          options={Array.from(new Set((rows ?? []).map((r) => r.market_name ?? "").filter(Boolean)))}
          onSelect={(v) => setMandi(v === mandi ? "" : v)}
          searchPlaceholder="Search mandis"
          testID="price-mandi"
        />
        <Text style={adminStyles.note}>
          Correcting a price publishes your figure at once and keeps what the message said in the log. Another reading
          of the same mandi, day and grade steps aside; other grades that mandi quoted that day are left alone. A later
          import of the same chat will not undo your correction.
        </Text>
      </Panel>

      {adding ? (
        <Panel testID="price-add-panel" title={`Add a ${commodity || "commodity"} price`}>
          <PriceForm
            testID="price-new"
            form={form}
            onChange={setForm}
            onSubmit={save}
            onCancel={() => setAdding(false)}
            submitLabel="Publish this price"
            busy={busy}
          />
        </Panel>
      ) : null}

      {editing ? (
        <Panel testID="price-edit-panel" title={`Correct ${editing.market_name} · ${editing.observed_on}`}>
          {editing.source_text ? (
            <View style={styles.quote}>
              <Text style={styles.quoteText}>{editing.source_text}</Text>
            </View>
          ) : null}
          <PriceForm
            testID="price-edit"
            form={form}
            onChange={setForm}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            submitLabel="Save the correction"
            busy={busy}
          />
        </Panel>
      ) : null}

      {!commodityId ? (
        <Panel title="Prices">
          <Text style={adminStyles.note}>Choose a commodity to see its published prices.</Text>
        </Panel>
      ) : rows === null ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Panel testID="price-list" title={`Published prices (${total})`}>
          {rows.length === 0 ? (
            <Text style={adminStyles.note}>No published prices for this commodity yet.</Text>
          ) : null}
          {rows.map((row) => (
            <View key={row.id} testID={`price-row-${row.id}`} style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={adminStyles.cellText}>
                  {row.observed_on} · {row.market_name}
                  {row.grade ? ` · ${row.grade}` : ""}
                </Text>
                <Text style={adminStyles.mutedText}>
                  {rupees(row.modal_price)}
                  {row.min_price || row.max_price ? ` (${rupees(row.min_price)} – ${rupees(row.max_price)})` : ""}
                  {row.arrivals
                    ? ` · ${Math.round(row.arrivals)} ${MEASURE[row.arrivals_unit ?? ""] ?? "(measure not stated)"}`
                    : ""}
                </Text>
                {row.edited_by_admin ? (
                  <Text style={styles.edited}>
                    Edited by you{row.original?.modal_price ? ` · message said ${rupees(row.original.modal_price as number)}` : ""}
                  </Text>
                ) : null}
              </View>
              <Pressable testID={`price-edit-${row.id}`} onPress={() => startEdit(row)} style={styles.btn}>
                <Text style={styles.btnText}>Edit</Text>
              </Pressable>
            </View>
          ))}
          {pages > 1 ? (
            <View style={styles.pager}>
              <AppButton
                testID="price-prev"
                label="Previous"
                variant="outline"
                disabled={page <= 1}
                onPress={() => {
                  const p = page - 1;
                  setPage(p);
                  load(p);
                }}
              />
              <Text style={adminStyles.mutedText}>
                Page {page} of {pages}
              </Text>
              <AppButton
                testID="price-next"
                label="Next"
                variant="outline"
                disabled={page >= pages}
                onPress={() => {
                  const p = page + 1;
                  setPage(p);
                  load(p);
                }}
              />
            </View>
          ) : null}
        </Panel>
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    paddingVertical: spacing.sm,
  },
  edited: { fontFamily: fonts.semibold, fontSize: 11, color: colors.brand },
  btn: { backgroundColor: colors.brandTint, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 8 },
  btnText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.brand },
  quote: { backgroundColor: colors.surfaceMuted, borderRadius: radius.sm, padding: spacing.sm },
  quoteText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm, paddingTop: spacing.sm },
});
