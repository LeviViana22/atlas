import { createContext, type ReactNode, useContext } from "react";
import type { CatalogSearchService } from "../application/catalog-search";

const CatalogSearchServiceContext = createContext<CatalogSearchService | null>(null);

interface CatalogSearchServiceProviderProps {
  children: ReactNode;
  service: CatalogSearchService;
}

export function CatalogSearchServiceProvider({
  children,
  service,
}: CatalogSearchServiceProviderProps) {
  return (
    <CatalogSearchServiceContext.Provider value={service}>
      {children}
    </CatalogSearchServiceContext.Provider>
  );
}

export function useCatalogSearchService(): CatalogSearchService {
  const service = useContext(CatalogSearchServiceContext);
  if (!service) throw new Error("CatalogSearchServiceProvider is missing.");
  return service;
}
