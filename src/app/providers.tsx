import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "motion/react";
import { type ReactNode, useState } from "react";
import type { CatalogSearchService } from "../application/catalog-search";
import type { LibraryRepository } from "../application/library-repository";
import { CatalogSearchServiceProvider } from "../hooks/use-catalog-search-service";
import { LibraryRepositoryProvider } from "../hooks/use-library-repository";
import { createRuntimeCatalogSearchService } from "../infrastructure/runtime-catalog-search-service";
import { createRuntimeLibraryRepository } from "../infrastructure/runtime-library-repository";

interface AppProvidersProps {
  catalogSearchService?: CatalogSearchService;
  children: ReactNode;
  libraryRepository?: LibraryRepository;
}

export function AppProviders({
  catalogSearchService,
  children,
  libraryRepository,
}: AppProvidersProps) {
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
  const [defaultCatalogSearchService] = useState(createRuntimeCatalogSearchService);
  const [defaultRepository] = useState(createRuntimeLibraryRepository);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <CatalogSearchServiceProvider service={catalogSearchService ?? defaultCatalogSearchService}>
          <LibraryRepositoryProvider repository={libraryRepository ?? defaultRepository}>
            <Tooltip.Provider delayDuration={350}>{children}</Tooltip.Provider>
          </LibraryRepositoryProvider>
        </CatalogSearchServiceProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
