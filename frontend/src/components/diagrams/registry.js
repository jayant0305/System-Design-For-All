import { lazy } from 'react';

// component_key (from the diagrams table) -> lazily-loaded interactive component.
// Keys not present here fall back to StaticDiagramPlaceholder.
export const DIAGRAM_REGISTRY = {
  consistent_hashing_ring: lazy(() => import('./consistent-hashing/ConsistentHashingDiagram.jsx')),
  rate_limiting_algorithms: lazy(() => import('./rate-limiting/RateLimitAlgorithmsDiagram.jsx')),
  key_value_store_quorum: lazy(() => import('./key-value-store/KeyValueStoreDiagram.jsx')),
  unique_id_snowflake: lazy(() => import('./unique-id-generation/UniqueIdGenerationDiagram.jsx')),
};
