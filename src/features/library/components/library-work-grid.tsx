import { useVirtualizer } from "@tanstack/react-virtual";
import { motion } from "motion/react";
import { type RefObject, useLayoutEffect, useState } from "react";
import { WorkCard } from "../../../components/media/work-card";
import { tabTransition } from "../../../design-system/motion";
import type { LibraryWork } from "../../../domain/work";

const VIRTUALIZATION_THRESHOLD = 80;
const GRID_MIN_CARD_WIDTH = 208;
const GRID_COLUMN_GAP = 20;
const GRID_ROW_GAP = 32;

interface LibraryWorkGridProps {
  onOpen: (workId: string) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  view: "grid" | "list";
  works: LibraryWork[];
}

export function LibraryWorkGrid({ onOpen, scrollRef, view, works }: LibraryWorkGridProps) {
  if (works.length <= VIRTUALIZATION_THRESHOLD) {
    return (
      <motion.div
        animate={{ opacity: 1, y: 0 }}
        className="library-grid"
        data-view={view}
        exit={{ opacity: 0, y: -8 }}
        initial={{ opacity: 0, y: 14 }}
        transition={tabTransition}
      >
        {works.map((work) => (
          <WorkCard key={work.id} onOpen={onOpen} view={view} work={work} />
        ))}
      </motion.div>
    );
  }

  return <VirtualLibraryWorkGrid onOpen={onOpen} scrollRef={scrollRef} view={view} works={works} />;
}

function VirtualLibraryWorkGrid({ onOpen, scrollRef, view, works }: LibraryWorkGridProps) {
  const width = useElementWidth(scrollRef);
  const columnCount =
    view === "list"
      ? 1
      : Math.max(
          1,
          Math.floor((width + GRID_COLUMN_GAP) / (GRID_MIN_CARD_WIDTH + GRID_COLUMN_GAP)),
        );
  const rowCount = Math.ceil(works.length / columnCount);
  const virtualizer = useVirtualizer({
    count: rowCount,
    estimateSize: () => (view === "list" ? 86 : 455),
    gap: view === "list" ? 0 : GRID_ROW_GAP,
    getScrollElement: () => scrollRef.current,
    overscan: 3,
  });

  return (
    <motion.div
      animate={{ opacity: 1 }}
      className="library-virtual-grid"
      data-view={view}
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      style={{ height: virtualizer.getTotalSize() }}
      transition={tabTransition}
    >
      {virtualizer.getVirtualItems().map((virtualRow) => {
        const start = virtualRow.index * columnCount;
        const rowWorks = works.slice(start, start + columnCount);
        return (
          <div
            className="library-virtual-grid__row"
            data-index={virtualRow.index}
            data-view={view}
            key={virtualRow.key}
            ref={virtualizer.measureElement}
            style={{
              gridTemplateColumns:
                view === "grid" ? `repeat(${columnCount}, minmax(0, 1fr))` : "1fr",
              transform: `translateY(${virtualRow.start}px)`,
            }}
          >
            {rowWorks.map((work) => (
              <WorkCard key={work.id} onOpen={onOpen} view={view} work={work} />
            ))}
          </div>
        );
      })}
    </motion.div>
  );
}

function useElementWidth(ref: RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () => setWidth(element.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
