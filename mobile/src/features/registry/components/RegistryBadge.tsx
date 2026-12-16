import { StatusBadge } from "@/shared/ui/StatusBadge";
import { statusOf, type RegistryItem } from "../domain/registry";

export const RegistryBadge = ({ item }: { item: RegistryItem }) => <StatusBadge {...statusOf(item)} />;
