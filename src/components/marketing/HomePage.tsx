import { HomeExperience } from "./HomeExperience";
import { SLIDES } from "@/content/carousel";

type Props = {
  initialCityId: string;
};

/**
 * Public home shell. First hero poster is server-rendered so LCP paints
 * before hydration / carousel mount.
 */
export function HomePage({ initialCityId }: Props) {
  const poster = SLIDES[0]!.video.poster;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster}
        alt=""
        width={960}
        height={1736}
        decoding="async"
        fetchPriority="high"
        data-testid="home-lcp-poster"
        style={{
          position: "fixed",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          zIndex: 0,
          pointerEvents: "none",
        }}
        aria-hidden
      />
      <div style={{ position: "relative", zIndex: 1 }}>
        <HomeExperience initialCityId={initialCityId} />
      </div>
    </>
  );
}
