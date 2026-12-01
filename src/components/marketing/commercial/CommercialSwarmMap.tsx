"use client";

import { useRouter } from "next/navigation";
import { HomeSwarmMap } from "../HomeSwarmMap";

/**
 * Commercial-page map island — same swarm as home, commercial-only pins.
 */
export function CommercialSwarmMap() {
  const router = useRouter();
  return (
    <HomeSwarmMap
      commercialOnly
      className="absolute inset-0"
      onExplore={({ cityId } = {}) => {
        const q = cityId ? `?city=${encodeURIComponent(cityId)}` : "";
        router.push(`/map${q}`);
      }}
    />
  );
}
