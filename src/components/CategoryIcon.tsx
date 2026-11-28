'use client';

import React from 'react';
import {
  Briefcase,
  Store,
  Gift,
  Sparkles,
  Utensils,
  Home,
  Bus,
  Zap,
  ShoppingBag,
  Pill,
  Package,
  Tag,
  Coffee,
  ShoppingCart,
  Fuel,
  Film,
  Smartphone,
  BookOpen,
  Plane,
  Coins,
  TrendingUp,
  Receipt,
  Wrench,
  Car,
  HeartPulse,
  type LucideIcon,
} from 'lucide-react';

const EMOJI_MAP: Record<string, LucideIcon> = {
  '💼': Briefcase,
  '🏪': Store,
  '🎁': Gift,
  '✨': Sparkles,
  '🍛': Utensils,
  '🏠': Home,
  '🚌': Bus,
  '💡': Zap,
  '🛍️': ShoppingBag,
  '💊': Pill,
  '📦': Package,
  '🏷️': Tag,
  '☕': Coffee,
  '🛒': ShoppingCart,
  '⛽': Fuel,
  '🎬': Film,
  '📱': Smartphone,
  '📚': BookOpen,
  '✈️': Plane,
  '💰': Coins,
  '📈': TrendingUp,
  '🧾': Receipt,
  '🛠️': Wrench,
  '🚗': Car,
};

const KEYWORD_MAP: [RegExp, LucideIcon][] = [
  [/salary|income|wage|job|freelance|bonus/i, Briefcase],
  [/business|store|shop|sales|client/i, Store],
  [/gift|present|charity|donation/i, Gift],
  [/food|eat|dining|meal|restaurant|grocery|groceries|cafe|snack|breakfast|lunch|dinner/i, Utensils],
  [/coffee|tea|beverage|drink/i, Coffee],
  [/rent|house|housing|home|apartment|flat/i, Home],
  [/travel|transport|transit|bus|metro|train|taxi|cab|uber|ola/i, Bus],
  [/fuel|petrol|diesel|gas/i, Fuel],
  [/flight|air|plane/i, Plane],
  [/bill|bills|electricity|utility|water|power|light|internet|wifi|recharge/i, Zap],
  [/shop|shopping|cloth|dress|fashion|amazon|flipkart|purchase/i, ShoppingBag],
  [/health|medicine|medical|doctor|pharma|pill|hospital|clinic/i, Pill],
  [/fitness|gym|workout/i, HeartPulse],
  [/movie|entertainment|cinema|show|theatre|film|netflix|games|gaming/i, Film],
  [/phone|mobile|gadget|electronics/i, Smartphone],
  [/education|book|study|course|school|college|tuition/i, BookOpen],
  [/invest|stock|mutual|sip|crypto|trade/i, TrendingUp],
  [/repair|maintenance|hardware|tools/i, Wrench],
  [/car|bike|vehicle/i, Car],
  [/other|misc|general/i, Package],
];

interface CategoryIconProps {
  name?: string;
  icon?: string;
  size?: number;
  className?: string;
  color?: string;
}

export default function CategoryIcon({
  name = '',
  icon = '',
  size = 20,
  className = '',
  color,
}: CategoryIconProps) {
  let IconComponent: LucideIcon = Tag;

  // 1. Check if direct emoji match in emoji map
  if (icon && EMOJI_MAP[icon]) {
    IconComponent = EMOJI_MAP[icon];
  } else if (name) {
    // 2. Keyword match based on category name
    for (const [regex, Comp] of KEYWORD_MAP) {
      if (regex.test(name)) {
        IconComponent = Comp;
        break;
      }
    }
  }

  return (
    <IconComponent
      size={size}
      className={className}
      color={color}
      strokeWidth={2}
      style={{ display: 'inline-block', verticalAlign: 'middle' }}
    />
  );
}
