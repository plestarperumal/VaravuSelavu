import {
  Store,
  Smartphone,
  Package,
  Recycle,
  PlusCircle,
  ShoppingBag,
  Users,
  Home,
  Zap,
  Coffee,
  Truck,
  Box,
  Wrench,
  ArrowLeftRight,
  CircleDot,
  Wallet,
  Landmark,
  Receipt,
  Coins,
  Tag,
  Briefcase,
  Building2,
  Warehouse,
  Car,
  User,
  type LucideIcon,
} from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  Store,
  Home,
  Briefcase,
  Building2,
  Warehouse,
  Car,
  User,
  Smartphone,
  Package,
  Recycle,
  PlusCircle,
  ShoppingBag,
  Users,
  Zap,
  Coffee,
  Truck,
  Box,
  Wrench,
  ArrowLeftRight,
  CircleDot,
  Wallet,
  Landmark,
  Receipt,
  Coins,
  Tag,
};

export const AVAILABLE_ICONS = Object.keys(ICON_MAP);

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const IconComponent = ICON_MAP[name] ?? CircleDot;
  return <IconComponent className={className} style={style} />;
}
