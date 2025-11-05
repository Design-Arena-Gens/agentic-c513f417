import { Metadata } from "next";
import { InventoryDashboard } from "./components/inventory-dashboard";

export const metadata: Metadata = {
  title: "Inventory Dashboard · Small Business Control",
  description:
    "Control center for tracking stock levels, purchase orders, and suppliers across small business warehouses."
};

export default function Page() {
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <InventoryDashboard />
    </main>
  );
}
