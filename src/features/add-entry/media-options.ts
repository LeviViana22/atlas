import {
  BookOpenText,
  Clapperboard,
  Disc3,
  Gamepad2,
  type LucideIcon,
  MonitorPlay,
  PanelsTopLeft,
  Tv,
} from "lucide-react";
import type { MediaKind } from "../../domain/work";

export interface MediaOption {
  icon: LucideIcon;
  label: string;
  value: MediaKind;
}

export const mediaOptions: MediaOption[] = [
  { icon: BookOpenText, label: "Books", value: "book" },
  { icon: PanelsTopLeft, label: "Manga", value: "manga" },
  { icon: MonitorPlay, label: "Anime", value: "anime" },
  { icon: Clapperboard, label: "Films", value: "movie" },
  { icon: Tv, label: "Series", value: "series" },
  { icon: Gamepad2, label: "Games", value: "game" },
  { icon: Disc3, label: "Music", value: "album" },
];
