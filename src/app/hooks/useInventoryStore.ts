"use client";

import { useCallback, useEffect, useMemo, useReducer } from "react";
import {
  InventoryItem,
  InventorySnapshot,
  PurchaseOrder,
  StockStatus
} from "../lib/types";

type InventoryAction =
  | { type: "hydrate"; payload: InventorySnapshot }
  | { type: "set"; payload: InventorySnapshot }
  | { type: "addItem"; payload: InventoryItem }
  | { type: "updateItem"; payload: InventoryItem }
  | { type: "removeItem"; payload: string }
  | { type: "addPurchaseOrder"; payload: PurchaseOrder }
  | { type: "updatePurchaseOrder"; payload: PurchaseOrder }
  | { type: "removePurchaseOrder"; payload: string };

interface CreateItemInput
  extends Omit<
    InventoryItem,
    "id" | "lastUpdated" | "status" | "quantity" | "unitCost" | "unitPrice"
  > {
  quantity: number;
  unitCost: number;
  unitPrice: number;
  status?: StockStatus;
}

interface UpdateItemInput
  extends Partial<Omit<InventoryItem, "id" | "supplierId">> {
  supplierId?: string;
}

interface AdjustQuantityInput {
  id: string;
  delta: number;
  statusOverride?: StockStatus;
}

type ReducerState = InventorySnapshot;

const STORAGE_KEY = "inventory-app-state";

const cloneSnapshot = (input: InventorySnapshot): InventorySnapshot => ({
  ...input,
  items: input.items.map((item) => ({ ...item })),
  suppliers: input.suppliers.map((supplier) => ({ ...supplier })),
  purchaseOrders: input.purchaseOrders.map((order) => ({ ...order }))
});

const deriveStatus = (item: InventoryItem): StockStatus => {
  if (item.status === "back_order") {
    if (item.quantity > 0) {
      return item.quantity <= item.reorderPoint ? "low_stock" : "in_stock";
    }
    return "back_order";
  }

  if (item.quantity <= 0) {
    return "out_of_stock";
  }

  if (item.quantity <= item.reorderPoint) {
    return "low_stock";
  }

  return "in_stock";
};

const reducer = (state: ReducerState, action: InventoryAction): ReducerState => {
  switch (action.type) {
    case "hydrate":
      return action.payload;
    case "set":
      return action.payload;
    case "addItem":
      return {
        ...state,
        items: [action.payload, ...state.items]
      };
    case "updateItem": {
      const items = state.items.map((item) =>
        item.id === action.payload.id ? action.payload : item
      );
      return { ...state, items };
    }
    case "removeItem":
      return {
        ...state,
        items: state.items.filter((item) => item.id !== action.payload),
        purchaseOrders: state.purchaseOrders.filter(
          (po) => po.itemId !== action.payload
        )
      };
    case "addPurchaseOrder":
      return {
        ...state,
        purchaseOrders: [action.payload, ...state.purchaseOrders]
      };
    case "updatePurchaseOrder":
      return {
        ...state,
        purchaseOrders: state.purchaseOrders.map((po) =>
          po.id === action.payload.id ? action.payload : po
        )
      };
    case "removePurchaseOrder":
      return {
        ...state,
        purchaseOrders: state.purchaseOrders.filter((po) => po.id !== action.payload)
      };
    default:
      return state;
  }
};

const withStatus = (item: InventoryItem): InventoryItem => ({
  ...item,
  status: deriveStatus(item)
});

const parseSnapshot = (raw: string | null): InventorySnapshot | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as InventorySnapshot;
    return cloneSnapshot({
      ...parsed,
      items: parsed.items.map((item) => withStatus(item))
    });
  } catch {
    return null;
  }
};

export const useInventoryStore = (seed: InventorySnapshot) => {
  const [state, dispatch] = useReducer(reducer, seed, (initial) =>
    cloneSnapshot(initial)
  );

  useEffect(() => {
    const stored = parseSnapshot(localStorage.getItem(STORAGE_KEY));
    if (stored) {
      dispatch({ type: "hydrate", payload: stored });
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const createItem = useCallback(
    (input: CreateItemInput) => {
      const newItem: InventoryItem = withStatus({
        ...input,
        id: crypto.randomUUID(),
        lastUpdated: new Date().toISOString(),
        status: input.status ?? "in_stock"
      });
      dispatch({ type: "addItem", payload: newItem });
      return newItem;
    },
    [dispatch]
  );

  const updateItem = useCallback(
    (id: string, updates: UpdateItemInput) => {
      const target = state.items.find((item) => item.id === id);
      if (!target) return null;

      const next = withStatus({
        ...target,
        ...updates,
        lastUpdated: new Date().toISOString()
      });

      dispatch({ type: "updateItem", payload: next });
      return next;
    },
    [state.items]
  );

  const removeItem = useCallback((id: string) => {
    dispatch({ type: "removeItem", payload: id });
  }, []);

  const adjustQuantity = useCallback(
    ({ id, delta, statusOverride }: AdjustQuantityInput) => {
      const target = state.items.find((item) => item.id === id);
      if (!target) return null;

      const quantity = Math.max(0, target.quantity + delta);
      const next = withStatus({
        ...target,
        quantity,
        status: statusOverride ?? target.status,
        lastUpdated: new Date().toISOString()
      });
      dispatch({ type: "updateItem", payload: next });
      return next;
    },
    [state.items]
  );

  const upsertPurchaseOrder = useCallback(
    (input: Omit<PurchaseOrder, "id"> & { id?: string }) => {
      const order: PurchaseOrder = {
        id: input.id ?? crypto.randomUUID(),
        itemId: input.itemId,
        supplierId: input.supplierId,
        quantity: input.quantity,
        expectedDate: input.expectedDate,
        status: input.status
      };
      if (input.id) {
        dispatch({ type: "updatePurchaseOrder", payload: order });
      } else {
        dispatch({ type: "addPurchaseOrder", payload: order });
      }
      return order;
    },
    []
  );

  const removePurchaseOrder = useCallback((id: string) => {
    dispatch({ type: "removePurchaseOrder", payload: id });
  }, []);

  const reset = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    dispatch({ type: "set", payload: cloneSnapshot(seed) });
  }, [seed]);

  const stats = useMemo(() => {
    const totalItems = state.items.length;
    const stockValue = state.items.reduce(
      (acc, item) => acc + item.quantity * item.unitCost,
      0
    );
    const stockAtSellPrice = state.items.reduce(
      (acc, item) => acc + item.quantity * item.unitPrice,
      0
    );
    const lowStock = state.items.filter((item) => item.status === "low_stock").length;
    const outOfStock = state.items.filter((item) => item.status === "out_of_stock").length;
    const supplierCount = state.suppliers.length;
    return {
      totalItems,
      stockValue,
      stockAtSellPrice,
      lowStock,
      outOfStock,
      supplierCount
    };
  }, [state]);

  return {
    state,
    stats,
    createItem,
    updateItem,
    removeItem,
    adjustQuantity,
    upsertPurchaseOrder,
    removePurchaseOrder,
    reset
  };
};
