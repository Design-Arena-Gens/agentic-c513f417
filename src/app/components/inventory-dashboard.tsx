"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { ComponentType, SVGProps } from "react";
import {
  Dialog,
  Transition,
  Listbox
} from "@headlessui/react";
import {
  AdjustmentsHorizontalIcon,
  ArrowPathIcon,
  Bars3BottomLeftIcon,
  CalendarDaysIcon,
  ChevronUpDownIcon,
  CloudArrowUpIcon,
  DocumentArrowDownIcon,
  ExclamationTriangleIcon,
  FunnelIcon,
  PlusIcon,
  TruckIcon
} from "@heroicons/react/24/outline";
import {
  ArrowTrendingUpIcon,
  BoltIcon,
  CheckCircleIcon,
  CurrencyDollarIcon,
  ExclamationCircleIcon,
  PencilSquareIcon,
  TrashIcon
} from "@heroicons/react/24/solid";
import { format, parseISO } from "date-fns";
import { useInventoryStore } from "../hooks/useInventoryStore";
import snapshot from "../data/seed";
import {
  InventoryCategory,
  InventoryItem,
  InventorySnapshot,
  PurchaseOrder,
  StockStatus
} from "../lib/types";
import { cn, currency, statusCopy, warehouses } from "../lib/utils";

const categoryOptions: InventoryCategory[] = [
  "Electronics",
  "Office",
  "Furniture",
  "Hardware",
  "Food",
  "Misc"
];

const statusOptions: StockStatus[] = [
  "in_stock",
  "low_stock",
  "out_of_stock",
  "back_order"
];

const quantityPresets = [
  { label: "+5", value: 5 },
  { label: "+10", value: 10 },
  { label: "+25", value: 25 },
  { label: "-1", value: -1 },
  { label: "-5", value: -5 }
];

const defaultSnapshot: InventorySnapshot = snapshot;

interface ItemModalState {
  open: boolean;
  mode: "create" | "edit";
  item?: InventoryItem;
}

interface StockModalState {
  open: boolean;
  item?: InventoryItem;
}

interface PurchaseModalState {
  open: boolean;
  item?: InventoryItem;
  order?: PurchaseOrder;
}

const statusBadge = (status: StockStatus) => {
  const copy = statusCopy[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium",
        copy.color
      )}
    >
      {copy.label}
    </span>
  );
};

const ActionButton = ({
  icon: Icon,
  label,
  onClick
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-slate-100 shadow-sm transition hover:bg-white/10"
  >
    <Icon className="h-4 w-4" />
    {label}
  </button>
);

const StatCard = ({
  title,
  value,
  icon: Icon,
  highlight
}: {
  title: string;
  value: string;
  highlight?: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}) => (
  <div className="rounded-2xl border border-white/10 bg-white/5 p-5 shadow-lg shadow-slate-900/30">
    <div className="flex items-center justify-between">
      <div className="rounded-lg bg-brand-500/20 p-2 text-brand-200">
        <Icon className="h-6 w-6" />
      </div>
      {highlight && (
        <span className="text-xs font-medium uppercase tracking-wide text-brand-200">
          {highlight}
        </span>
      )}
    </div>
    <div className="mt-6 space-y-1">
      <p className="text-sm text-slate-300">{title}</p>
      <p className="text-3xl font-semibold text-white">{value}</p>
    </div>
  </div>
);

const EmptyState = ({ onCreate }: { onCreate: () => void }) => (
  <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/40 p-12 text-center">
    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-500/10 text-brand-200">
      <CloudArrowUpIcon className="h-8 w-8" />
    </div>
    <h3 className="mt-6 text-lg font-semibold text-white">Start cataloging items</h3>
    <p className="mt-2 text-sm text-slate-300">
      Track stock levels, suppliers, and purchase orders in one collaborative workspace.
    </p>
    <button
      onClick={onCreate}
      className="mt-8 inline-flex items-center gap-2 rounded-full bg-brand-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-500/40 transition hover:-translate-y-0.5 hover:bg-brand-400"
    >
      <PlusIcon className="h-4 w-4" />
      New inventory item
    </button>
  </div>
);

const SupplierBadge = ({ name }: { name: string }) => (
  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
    {name}
  </span>
);

const WarehouseBadge = ({ name }: { name: string }) => (
  <span className="rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200">
    {name} hub
  </span>
);

const PurchaseStatusPill = ({ status }: { status: PurchaseOrder["status"] }) => {
  const copy: Record<PurchaseOrder["status"], string> = {
    pending: "Pending",
    ordered: "Ordered",
    received: "Received"
  };
  const palette: Record<PurchaseOrder["status"], string> = {
    pending: "bg-amber-500/20 text-amber-200 border-amber-400/40",
    ordered: "bg-sky-500/15 text-sky-200 border-sky-400/40",
    received: "bg-emerald-500/15 text-emerald-200 border-emerald-400/40"
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium",
        palette[status]
      )}
    >
      {copy[status]}
    </span>
  );
};

type ItemFormValues = {
  name: string;
  sku: string;
  category: InventoryCategory;
  quantity: number;
  reorderPoint: number;
  unitCost: number;
  unitPrice: number;
  supplierId: string;
  warehouse: InventoryItem["warehouse"];
  notes: string;
};

type PurchaseFormValues = {
  quantity: number;
  expectedDate: string;
  status: PurchaseOrder["status"];
  supplierId: string;
};

const ItemModal = ({
  state,
  onClose,
  onSubmit,
  suppliers
}: {
  state: ItemModalState;
  onClose: () => void;
  onSubmit: (
    payload:
      | { mode: "create"; data: ItemFormValues }
      | { mode: "edit"; id: string; data: ItemFormValues }
  ) => void;
  suppliers: InventorySnapshot["suppliers"];
}) => {
  const item = state.item;
  const defaults = useMemo<ItemFormValues>(() => (
    {
      name: item?.name ?? "",
      sku: item?.sku ?? "",
      category: item?.category ?? "Electronics",
      quantity: item?.quantity ?? 0,
      reorderPoint: item?.reorderPoint ?? 10,
      unitCost: item?.unitCost ?? 0,
      unitPrice: item?.unitPrice ?? 0,
      supplierId: item?.supplierId ?? suppliers[0]?.id ?? "",
      warehouse: item?.warehouse ?? "North",
      notes: item?.notes ?? ""
    }
  ), [item, suppliers]);
  const [form, setForm] = useState<ItemFormValues>(defaults);

  useEffect(() => {
    if (state.open) {
      setForm(defaults);
    }
  }, [state.open, defaults]);

  const [error, setError] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!form.name || !form.sku) {
      setError("Name and SKU are required.");
      return;
    }
    if (!form.supplierId) {
      setError("Supplier selection is required.");
      return;
    }
    setError(null);
    if (state.mode === "create") {
      onSubmit({
        mode: "create",
        data: form
      });
    } else if (item) {
      onSubmit({
        mode: "edit",
        id: item.id,
        data: form
      });
    }
  };

  return (
    <Transition show={state.open} as={Fragment}>
      <Dialog as="div" className="relative z-40" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-6">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-3xl border border-white/10 bg-slate-900/95 shadow-xl">
                <div className="border-b border-white/10 bg-white/5 px 6 py-5 px-6">
                  <Dialog.Title className="text-lg font-semibold text-white">
                    {state.mode === "create" ? "New inventory item" : "Edit item"}
                  </Dialog.Title>
                  <Dialog.Description className="mt-1 text-sm text-slate-300">
                    Track stock levels, supplier details, and pricing in real time.
                  </Dialog.Description>
                </div>
                <div className="space-y-5 px-6 py-6">
                  {error && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">
                      <ExclamationTriangleIcon className="h-4 w-4" />
                      {error}
                    </div>
                  )}
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Item name</span>
                      <input
                        value={form.name}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, name: event.target.value }))
                        }
                        placeholder="Wireless barcode scanner"
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">SKU</span>
                      <input
                        value={form.sku}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, sku: event.target.value.toUpperCase() }))
                        }
                        placeholder="SKU-00045"
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm uppercase tracking-wide text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Category</span>
                      <select
                        value={form.category}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, category: event.target.value as InventoryCategory }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      >
                        {categoryOptions.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Warehouse</span>
                      <select
                        value={form.warehouse}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, warehouse: event.target.value as InventoryItem["warehouse"] }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      >
                        {warehouses.map((warehouse) => (
                          <option key={warehouse} value={warehouse}>
                            {warehouse}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Quantity on hand</span>
                      <input
                        type="number"
                        min={0}
                        value={form.quantity}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            quantity: Number(event.target.value ?? 0)
                          }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Reorder point</span>
                      <input
                        type="number"
                        min={0}
                        value={form.reorderPoint}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            reorderPoint: Number(event.target.value ?? 0)
                          }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Unit cost</span>
                      <input
                        type="number"
                        min={0}
                        value={form.unitCost}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            unitCost: Number(event.target.value ?? 0)
                          }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <label className="space-y-2 text-sm">
                      <span className="text-slate-300">Unit sale price</span>
                      <input
                        type="number"
                        min={0}
                        value={form.unitPrice}
                        onChange={(event) =>
                          setForm((prev) => ({
                            ...prev,
                            unitPrice: Number(event.target.value ?? 0)
                          }))
                        }
                        className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                      />
                    </label>
                    <div className="space-y-2 text-sm md:col-span-2">
                      <span className="text-slate-300">Supplier</span>
                      <Listbox
                        value={form.supplierId}
                        onChange={(value) =>
                          setForm((prev) => ({
                            ...prev,
                            supplierId: value
                          }))
                        }
                      >
                        <div className="relative">
                          <Listbox.Button className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-left text-sm text-white outline-none transition focus:border-brand-400">
                            <span>
                              {suppliers.find((supplier) => supplier.id === form.supplierId)?.name ??
                                "Select supplier"}
                            </span>
                            <ChevronUpDownIcon className="h-4 w-4 text-slate-300" />
                          </Listbox.Button>
                          <Transition
                            as={Fragment}
                            enter="transition ease-out duration-100"
                            enterFrom="transform opacity-0 scale-95"
                            enterTo="transform opacity-100 scale-100"
                            leave="transition ease-in duration-75"
                            leaveFrom="transform opacity-100 scale-100"
                            leaveTo="transform opacity-0 scale-95"
                          >
                            <Listbox.Options className="absolute z-10 mt-2 w-full overflow-hidden rounded-xl border border-white/10 bg-slate-900 shadow-xl">
                              {suppliers.map((supplier) => (
                                <Listbox.Option
                                  key={supplier.id}
                                  value={supplier.id}
                                  className={({ active }) =>
                                    cn(
                                      "cursor-pointer px-4 py-2 text-sm text-slate-200",
                                      active && "bg-brand-500/20 text-brand-100"
                                    )
                                  }
                                >
                                  <div className="flex flex-col">
                                    <span className="font-medium">{supplier.name}</span>
                                    <span className="text-xs text-slate-400">
                                      Lead time: {supplier.leadTimeDays} days
                                    </span>
                                  </div>
                                </Listbox.Option>
                              ))}
                            </Listbox.Options>
                          </Transition>
                        </div>
                      </Listbox>
                    </div>
                    <label className="space-y-2 text-sm md:col-span-2">
                      <span className="text-slate-300">Notes</span>
                      <textarea
                        rows={3}
                        value={form.notes}
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, notes: event.target.value }))
                        }
                        className="w-full resize-none rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                        placeholder="Reminders or handling instructions"
                      />
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/10 bg-white/5 px-6 py-4">
                  <button
                    className="rounded-full px-4 py-2 text-sm font-semibold text-slate-300 transition hover:text-white"
                    onClick={onClose}
                    type="button"
                  >
                    Cancel
                  </button>
                  <button
                    className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
                    onClick={handleSubmit}
                    type="button"
                  >
                    {state.mode === "create" ? (
                      <>
                        <PlusIcon className="h-4 w-4" />
                        Save item
                      </>
                    ) : (
                      <>
                        <CheckCircleIcon className="h-4 w-4" />
                        Update item
                      </>
                    )}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

const StockModal = ({
  state,
  onClose,
  onAdjust
}: {
  state: StockModalState;
  onClose: () => void;
  onAdjust: (input: { id: string; delta: number }) => void;
}) => {
  const item = state.item;
  const [adjustment, setAdjustment] = useState(10);

  useEffect(() => {
    if (state.open) {
      setAdjustment(10);
    }
  }, [state.open, state.item?.id]);

  if (!item) return null;

  const handleApply = (delta: number) => {
    onAdjust({ id: item.id, delta });
  };

  const handleSubmit = () => {
    onAdjust({ id: item.id, delta: adjustment });
    onClose();
  };

  return (
    <Transition show={state.open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-6">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 translate-y-2"
              enterTo="opacity-100 translate-y-0"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0"
              leaveTo="opacity-0 translate-y-1"
            >
              <Dialog.Panel className="w-full max-w-lg rounded-3xl border border-white/10 bg-slate-900/95 p-6 shadow-xl">
                <Dialog.Title className="text-lg font-semibold text-white">
                  Adjust stock levels
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-slate-300">
                  Apply quick transfers to keep quantities aligned with reality.
                </Dialog.Description>

                <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-white">{item.name}</p>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        SKU: {item.sku}
                      </p>
                    </div>
                    {statusBadge(item.status)}
                  </div>
                  <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-400">
                        Quantity
                      </dt>
                      <dd className="text-lg font-semibold text-white">{item.quantity}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-400">
                        Reorder point
                      </dt>
                      <dd className="text-lg font-semibold text-white">{item.reorderPoint}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-slate-400">
                        Warehouse
                      </dt>
                      <dd className="text-lg font-semibold text-white">{item.warehouse}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap gap-3">
                    {quantityPresets.map((preset) => (
                      <button
                        key={preset.label}
                        onClick={() => handleApply(preset.value)}
                        className={cn(
                          "rounded-full border border-white/10 px-3 py-2 text-sm font-medium text-slate-200 transition",
                          preset.value > 0
                            ? "bg-emerald-500/15 hover:bg-emerald-500/20"
                            : "bg-rose-500/10 hover:bg-rose-500/20"
                        )}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <label className="block space-y-2 text-sm">
                    <span className="text-slate-300">Custom adjustment</span>
                    <input
                      type="number"
                      value={adjustment}
                      onChange={(event) => setAdjustment(Number(event.target.value ?? 0))}
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-sm text-white outline-none transition focus:border-brand-400"
                    />
                  </label>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <button
                    onClick={onClose}
                    className="text-sm font-semibold text-slate-300 transition hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
                  >
                    <BoltIcon className="h-4 w-4" />
                    Apply adjustment
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

const PurchaseOrderModal = ({
  state,
  onClose,
  onSubmit,
  suppliers
}: {
  state: PurchaseModalState;
  onClose: () => void;
  onSubmit: (payload: { id?: string; itemId: string; supplierId: string; quantity: number; expectedDate: string; status: PurchaseOrder["status"] }) => void;
  suppliers: InventorySnapshot["suppliers"];
}) => {
  const item = state.item;
  const defaults = useMemo<PurchaseFormValues>(
    () => {
      const primarySupplierId =
        state.order?.supplierId ?? item?.supplierId ?? suppliers[0]?.id ?? "";
      const supplier = suppliers.find((entry) => entry.id === primarySupplierId);
      const fallbackDate = new Date(
        Date.now() + (supplier?.leadTimeDays ?? 7) * 24 * 60 * 60 * 1000
      )
        .toISOString()
        .slice(0, 10);
      return {
        quantity: state.order?.quantity ?? Math.max(item?.reorderPoint ?? 10, 1),
        expectedDate: state.order?.expectedDate
          ? state.order.expectedDate.slice(0, 10)
          : fallbackDate,
        status: state.order?.status ?? "pending",
        supplierId: primarySupplierId
      };
    },
    [state.order, item, suppliers]
  );
  const [form, setForm] = useState<PurchaseFormValues>(defaults);

  useEffect(() => {
    if (state.open) {
      setForm(defaults);
    }
  }, [state.open, defaults]);

  if (!item) return null;

  const handleSubmit = () => {
    onSubmit({
      id: state.order?.id,
      itemId: item.id,
      supplierId: form.supplierId,
      quantity: form.quantity,
      expectedDate: new Date(form.expectedDate).toISOString(),
      status: form.status
    });
  };

  return (
    <Transition show={state.open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-6">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 translate-y-2"
              enterTo="opacity-100 translate-y-0"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0"
              leaveTo="opacity-0 translate-y-1"
            >
              <Dialog.Panel className="w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900/95 p-6">
                <Dialog.Title className="text-lg font-semibold text-white">
                  Plan purchase order
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-slate-300">
                  Forecast replenishment and keep suppliers accountable.
                </Dialog.Description>

                <div className="mt-6 space-y-4">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-200">
                    <p className="text-sm font-semibold text-white">{item.name}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <SupplierBadge
                        name={
                          suppliers.find((supplier) => supplier.id === item.supplierId)?.name ??
                          "Supplier unavailable"
                        }
                      />
                      <WarehouseBadge name={item.warehouse} />
                      <span className="text-xs uppercase tracking-wide text-slate-400">
                        Current stock: {item.quantity}
                      </span>
                    </div>
                  </div>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-300">Supplier</span>
                    <select
                      value={form.supplierId}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, supplierId: event.target.value }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-white outline-none transition focus:border-brand-400"
                    >
                      {suppliers.map((supplier) => (
                        <option key={supplier.id} value={supplier.id}>
                          {supplier.name} · {supplier.leadTimeDays} day lead time
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-300">Quantity to order</span>
                    <input
                      type="number"
                      min={1}
                      value={form.quantity}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, quantity: Number(event.target.value ?? 1) }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-white outline-none transition focus:border-brand-400"
                    />
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-300">Expected arrival</span>
                    <input
                      type="date"
                      value={form.expectedDate}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, expectedDate: event.target.value }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-white outline-none transition focus:border-brand-400"
                    />
                  </label>
                  <label className="space-y-2 text-sm">
                    <span className="text-slate-300">Order status</span>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          status: event.target.value as PurchaseOrder["status"]
                        }))
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/70 px-4 py-2.5 text-white outline-none transition focus:border-brand-400"
                    >
                      <option value="pending">Pending approval</option>
                      <option value="ordered">Placed with supplier</option>
                      <option value="received">Received in warehouse</option>
                    </select>
                  </label>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <button
                    onClick={onClose}
                    className="text-sm font-semibold text-slate-300 transition hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-400"
                  >
                    <TruckIcon className="h-4 w-4" />
                    Save order plan
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};

const InventoryTable = ({
  items,
  suppliers,
  onAdjustStock,
  onEdit,
  onPurchasePlan,
  onDelete
}: {
  items: InventoryItem[];
  suppliers: InventorySnapshot["suppliers"];
  onAdjustStock: (item: InventoryItem) => void;
  onEdit: (item: InventoryItem) => void;
  onPurchasePlan: (item: InventoryItem) => void;
  onDelete: (item: InventoryItem) => void;
}) => {
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-slate-900/50 p-12 text-center text-sm text-slate-300">
        <ExclamationCircleIcon className="mx-auto h-10 w-10 text-slate-500" />
        <p className="mt-4 font-medium text-white">No items match the current filters.</p>
        <p className="mt-1 text-sm text-slate-400">
          Adjust filters or add inventory to populate this view.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-900/60">
      <table className="min-w-full divide-y divide-white/5">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
            <th className="px-6 py-4">Item</th>
            <th className="px-6 py-4">Warehouse</th>
            <th className="px-6 py-4">Supplier</th>
            <th className="px-6 py-4 text-right">On hand</th>
            <th className="px-6 py-4 text-right">Unit cost</th>
            <th className="px-6 py-4 text-right">Sale price</th>
            <th className="px-6 py-4 text-right">Updated</th>
            <th className="px-6 py-4"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5 text-sm text-slate-200">
          {items.map((item) => {
            const supplier = suppliers.find((entry) => entry.id === item.supplierId);
            return (
              <tr key={item.id} className="hover:bg-white/5">
                <td className="space-y-2 px-6 py-5">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-brand-500/10 p-3 text-brand-200">
                      <Bars3BottomLeftIcon className="h-6 w-6" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">{item.name}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-slate-400">
                        <span>{item.sku}</span>
                        <span className="text-slate-500">•</span>
                        <span>{item.category}</span>
                      </div>
                    </div>
                  </div>
                  <div>{statusBadge(item.status)}</div>
                </td>
                <td className="px-6 py-5">
                  <WarehouseBadge name={item.warehouse} />
                </td>
                <td className="px-6 py-5">
                  {supplier ? <SupplierBadge name={supplier.name} /> : "—"}
                </td>
                <td className="px-6 py-5 text-right">
                  <div className="font-semibold text-white">{item.quantity}</div>
                  <div className="text-xs text-slate-400">
                    Reorder @ {item.reorderPoint}
                  </div>
                </td>
                <td className="px-6 py-5 text-right">{currency(item.unitCost)}</td>
                <td className="px-6 py-5 text-right">{currency(item.unitPrice)}</td>
                <td className="px-6 py-5 text-right text-xs text-slate-400">
                  {format(parseISO(item.lastUpdated), "MMM d, yyyy")}
                </td>
                <td className="px-6 py-5">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <ActionButton
                      icon={ArrowPathIcon}
                      label="Adjust"
                      onClick={() => onAdjustStock(item)}
                    />
                    <ActionButton
                      icon={TruckIcon}
                      label="Restock"
                      onClick={() => onPurchasePlan(item)}
                    />
                    <ActionButton
                      icon={PencilSquareIcon}
                      label="Edit"
                      onClick={() => onEdit(item)}
                    />
                    <button
                      onClick={() => onDelete(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-100 transition hover:bg-rose-500/20"
                    >
                      <TrashIcon className="h-4 w-4" />
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

const PurchaseTimeline = ({
  orders,
  items,
  suppliers,
  onEdit
}: {
  orders: PurchaseOrder[];
  items: InventoryItem[];
  suppliers: InventorySnapshot["suppliers"];
  onEdit: (order: PurchaseOrder, item: InventoryItem) => void;
}) => {
  if (orders.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-slate-900/40 p-10 text-center text-sm text-slate-300">
        <DocumentArrowDownIcon className="mx-auto h-8 w-8 text-slate-500" />
        <p className="mt-4 font-medium text-white">No purchase orders on record.</p>
        <p className="mt-1 text-sm text-slate-400">
          Create a restock plan from any item to start tracking orders.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {orders.map((order) => {
        const item = items.find((entry) => entry.id === order.itemId);
        if (!item) return null;
        const supplier = suppliers.find((entry) => entry.id === order.supplierId);

        return (
          <div
            key={order.id}
            className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200 md:flex-row md:items-center md:justify-between"
          >
            <div className="flex items-start gap-4">
              <div className="rounded-xl bg-brand-500/15 p-3 text-brand-200">
                <CalendarDaysIcon className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm font-semibold text-white">{item?.name}</p>
                  <PurchaseStatusPill status={order.status} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs uppercase tracking-wide text-slate-400">
                  <span>Qty {order.quantity}</span>
                  <span>Expected {format(parseISO(order.expectedDate), "MMM d")}</span>
                  {supplier && <SupplierBadge name={supplier.name} />}
                </div>
              </div>
            </div>
            <button
              onClick={() => onEdit(order, item)}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              <AdjustmentsHorizontalIcon className="h-4 w-4" />
              Update status
            </button>
          </div>
        );
      })}
    </div>
  );
};

const Toolbar = ({
  search,
  setSearch,
  category,
  setCategory,
  status,
  setStatus,
  onCreate,
  onReset
}: {
  search: string;
  setSearch: (value: string) => void;
  category: string;
  setCategory: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  onCreate: () => void;
  onReset: () => void;
}) => (
  <div className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/5 p-5 lg:flex-row lg:items-center lg:justify-between">
    <div className="flex flex-1 flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative flex-1">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search SKU, name, supplier..."
          className="w-full rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-3 text-sm text-white outline-none transition focus:border-brand-400"
        />
        <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-xs uppercase tracking-wide text-slate-400">
          Enter
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/70 px-3 py-2 text-xs text-slate-200">
          <FunnelIcon className="h-4 w-4 text-slate-400" />
          Filters
        </div>
        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-xs text-white outline-none transition focus:border-brand-400"
        >
          <option value="all">All categories</option>
          {categoryOptions.map((entry) => (
            <option key={entry} value={entry}>
              {entry}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-xs text-white outline-none transition focus:border-brand-400"
        >
          <option value="all">All statuses</option>
          {statusOptions.map((entry) => (
            <option key={entry} value={entry}>
              {statusCopy[entry].label}
            </option>
          ))}
        </select>
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-end gap-3">
      <button
        onClick={onReset}
        className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
      >
        <ArrowPathIcon className="h-4 w-4" />
        Reset demo data
      </button>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-400"
      >
        <PlusIcon className="h-4 w-4" />
        New item
      </button>
    </div>
  </div>
);

const InsightsBanner = ({
  stats
}: {
  stats: ReturnType<typeof useInventoryStore>["stats"];
}) => (
  <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-brand-500/20 via-transparent to-slate-900/80 p-6">
    <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-sm uppercase tracking-[0.35em] text-brand-200">Inventory pulse</p>
        <h2 className="mt-2 text-2xl font-semibold text-white">
          {stats.lowStock + stats.outOfStock} SKUs require attention
        </h2>
        <p className="mt-1 max-w-xl text-sm text-brand-100">
          Use the quick filters to priorities replenishment tasks and keep shelves ready for sale.
        </p>
      </div>
      <div className="grid gap-4 text-sm text-slate-200 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Stock on hand value</p>
          <p className="mt-2 text-xl font-semibold text-white">
            {currency(stats.stockValue)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Potential revenue {currency(stats.stockAtSellPrice)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Suppliers engaged</p>
          <p className="mt-2 text-xl font-semibold text-white">{stats.supplierCount}</p>
          <p className="mt-1 text-xs text-slate-400">
            Keep lead times updated to improve restock accuracy.
          </p>
        </div>
      </div>
    </div>
  </div>
);

const heroGradient =
  "relative isolate overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950";

const Hero = ({
  generatedAt
}: {
  generatedAt: string;
}) => (
  <div className={cn(heroGradient, "p-8 shadow-xl shadow-slate-950/40")}>
    <div className="absolute inset-0 -z-10">
      <div className="pointer-events-none absolute -top-20 right-20 h-60 w-60 rounded-full bg-brand-500/30 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-0 h-60 w-60 rounded-full bg-purple-500/20 blur-3xl" />
    </div>
    <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
      <div className="space-y-4">
        <span className="inline-flex items-center rounded-full border border-brand-400/30 bg-brand-500/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-brand-100">
          Inventory command center
        </span>
        <h1 className="text-3xl font-semibold text-white md:text-4xl">
          Inventory operations for small business teams
        </h1>
        <p className="max-w-2xl text-sm text-slate-300 md:text-base">
          Monitor stock health, supplier performance, and purchase orders with a single
          dashboard built for agile teams.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
            <CurrencyDollarIcon className="h-4 w-4 text-brand-200" />
            Track valuation & margin in real time
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
            <ArrowTrendingUpIcon className="h-4 w-4 text-brand-200" />
            Forecast restock with supplier insights
          </span>
        </div>
      </div>
      <div className="hidden rounded-3xl border border-white/10 bg-white/5 p-6 shadow-inner shadow-slate-950/40 md:block">
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-brand-500/20 p-3 text-brand-200">
            <Bars3BottomLeftIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">
              Snapshot generated {format(parseISO(generatedAt), "MMM d, yyyy")}
            </p>
            <p className="text-xs text-slate-400">
              Continuously synced across warehouse and finance.
            </p>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export const InventoryDashboard = () => {
  const store = useInventoryStore(defaultSnapshot);
  const { state, stats } = store;
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");

  const [itemModal, setItemModal] = useState<ItemModalState>({
    open: false,
    mode: "create"
  });
  const [stockModal, setStockModal] = useState<StockModalState>({
    open: false
  });
  const [purchaseModal, setPurchaseModal] = useState<PurchaseModalState>({
    open: false
  });
  const [deleteCandidate, setDeleteCandidate] = useState<InventoryItem | null>(null);

  const filteredItems = useMemo(() => {
    return state.items
      .filter((item) => {
        const matchesSearch =
          search.trim().length === 0 ||
          [item.name, item.sku, item.category]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase());
        const matchesCategory = category === "all" || item.category === category;
        const matchesStatus = status === "all" || item.status === status;
        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => (a.status > b.status ? 1 : -1));
  }, [state.items, search, category, status]);

  const handleDelete = (item: InventoryItem) => {
    setDeleteCandidate(item);
  };

  const confirmDelete = () => {
    if (!deleteCandidate) return;
    store.removeItem(deleteCandidate.id);
    setDeleteCandidate(null);
  };

  return (
    <div className="space-y-8 pb-16">
      <Hero generatedAt={state.generatedAt} />

      <InsightsBanner stats={stats} />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Tracked SKUs"
          value={stats.totalItems.toString()}
          icon={Bars3BottomLeftIcon}
          highlight="portfolio"
        />
        <StatCard
          title="Low stock alerts"
          value={stats.lowStock.toString()}
          icon={ExclamationTriangleIcon}
          highlight="attention"
        />
        <StatCard
          title="Out of stock"
          value={stats.outOfStock.toString()}
          icon={BoltIcon}
          highlight="critical"
        />
        <StatCard
          title="Suppliers"
          value={stats.supplierCount.toString()}
          icon={TruckIcon}
          highlight="network"
        />
      </div>

      <Toolbar
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        status={status}
        setStatus={setStatus}
        onCreate={() =>
          setItemModal({
            open: true,
            mode: "create"
          })
        }
        onReset={store.reset}
      />

      {state.items.length === 0 ? (
        <EmptyState
          onCreate={() =>
            setItemModal({
              open: true,
              mode: "create"
            })
          }
        />
      ) : (
        <InventoryTable
          items={filteredItems}
          suppliers={state.suppliers}
          onAdjustStock={(item) => setStockModal({ open: true, item })}
          onEdit={(item) =>
            setItemModal({
              open: true,
              mode: "edit",
              item
            })
          }
          onPurchasePlan={(item) =>
            setPurchaseModal({
              open: true,
              item
            })
          }
          onDelete={handleDelete}
        />
      )}

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Purchase order timeline</h2>
          <PurchaseTimeline
            orders={state.purchaseOrders}
            items={state.items}
            suppliers={state.suppliers}
            onEdit={(order, item) =>
              setPurchaseModal({
                open: true,
                order,
                item
              })
            }
          />
        </div>
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Supplier network</h2>
          <div className="space-y-4 rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-slate-200">
            {state.suppliers.map((supplier) => (
              <div
                key={supplier.id}
                className="rounded-2xl border border-white/10 bg-slate-900/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">{supplier.name}</p>
                  <span className="text-xs uppercase tracking-wide text-slate-400">
                    Lead time {supplier.leadTimeDays} days
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-400">{supplier.contactEmail}</p>
                {supplier.phone && (
                  <p className="text-xs text-slate-500">Phone {supplier.phone}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-6 text-sm text-slate-300">
        <h2 className="text-lg font-semibold text-white">Export & audit ready</h2>
        <p className="mt-2">
          Integrate this workspace with bookkeeping systems, share with auditors, or sync
          to procurement tools using the CSV export action.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10">
            <DocumentArrowDownIcon className="h-4 w-4" />
            Export snapshot
          </button>
          <button className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/70 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/10">
            <CloudArrowUpIcon className="h-4 w-4" />
            Connect automation
          </button>
        </div>
      </div>

      <ItemModal
        state={itemModal}
        suppliers={state.suppliers}
        onClose={() =>
          setItemModal({
            open: false,
            mode: "create"
          })
        }
        onSubmit={(payload) => {
          if (payload.mode === "create") {
            store.createItem(payload.data);
          } else {
            store.updateItem(payload.id, payload.data);
          }
          setItemModal({
            open: false,
            mode: "create"
          });
        }}
      />

      <StockModal
        state={stockModal}
        onClose={() => setStockModal({ open: false })}
        onAdjust={({ id, delta }) => {
          store.adjustQuantity({ id, delta });
          setStockModal({ open: false });
        }}
      />

      <PurchaseOrderModal
        state={purchaseModal}
        suppliers={state.suppliers}
        onClose={() => setPurchaseModal({ open: false })}
        onSubmit={(payload) => {
          store.upsertPurchaseOrder(payload);
          if (payload.status === "received" && payload.itemId) {
            store.adjustQuantity({ id: payload.itemId, delta: payload.quantity });
          }
          setPurchaseModal({ open: false });
        }}
      />

      <Transition show={Boolean(deleteCandidate)} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-50"
          onClose={() => setDeleteCandidate(null)}
        >
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-150"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-100"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-6">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-200"
                enterFrom="opacity-0 translate-y-2"
                enterTo="opacity-100 translate-y-0"
                leave="ease-in duration-150"
                leaveFrom="opacity-100 translate-y-0"
                leaveTo="opacity-0 translate-y-2"
              >
                <Dialog.Panel className="w-full max-w-md rounded-3xl border border-rose-500/20 bg-slate-950/90 p-6">
                  <div className="flex items-center gap-3 text-rose-200">
                    <ExclamationTriangleIcon className="h-6 w-6" />
                    <Dialog.Title className="text-lg font-semibold">
                      Remove inventory item
                    </Dialog.Title>
                  </div>
                  <Dialog.Description className="mt-2 text-sm text-slate-300">
                    This action deletes the SKU from the workspace and removes related purchase
                    plans. It cannot be undone.
                  </Dialog.Description>
                  {deleteCandidate && (
                    <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                      <p className="font-semibold text-white">{deleteCandidate.name}</p>
                      <p className="text-xs uppercase tracking-wide text-slate-400">
                        SKU {deleteCandidate.sku}
                      </p>
                    </div>
                  )}
                  <div className="mt-6 flex items-center justify-between">
                    <button
                      onClick={() => setDeleteCandidate(null)}
                      className="text-sm font-semibold text-slate-300 transition hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={confirmDelete}
                      className="inline-flex items-center gap-2 rounded-full bg-rose-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-400"
                    >
                      <TrashIcon className="h-4 w-4" />
                      Delete item
                    </button>
                  </div>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
};
