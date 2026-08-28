import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { type ReactNode, useState } from "react";
import type { LibraryRepository } from "../application/library-repository";
import { LibraryRepositoryProvider } from "../hooks/use-library-repository";
import { createRuntimeLibraryRepository } from "../infrastructure/runtime-library-repository";

interface AppProvidersProps {
  children: ReactNode;
  libraryRepository?: LibraryRepository;
}

export function AppProviders({ children, libraryRepository }: AppProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: 1,
            staleTime: 30_000,
          },
        },
      }),
  );
  const [defaultRepository] = useState(createRuntimeLibraryRepository);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <LibraryRepositoryProvider repository={libraryRepository ?? defaultRepository}>
          <Tooltip.Provider delayDuration={350}>{children}</Tooltip.Provider>
        </LibraryRepositoryProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
