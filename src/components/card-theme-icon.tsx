import {
  BriefcaseIcon,
  CalendarRangeIcon,
  Gamepad2Icon,
  GraduationCapIcon,
  HomeIcon,
  PiggyBankIcon,
  PlaneIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";

import type { CardTheme } from "@/lib/domain/enums";

const THEME_ICONS: Record<CardTheme, LucideIcon> = {
  daily: WalletIcon,
  school: GraduationCapIcon,
  family: HomeIcon,
  job: BriefcaseIcon,
  hobby: Gamepad2Icon,
  travel: PlaneIcon,
  savings: PiggyBankIcon,
  event: CalendarRangeIcon,
};

export function CardThemeIcon({
  theme,
  className,
}: {
  theme: CardTheme;
  className?: string;
}) {
  const Icon = THEME_ICONS[theme];
  return <Icon aria-hidden="true" className={className} />;
}
