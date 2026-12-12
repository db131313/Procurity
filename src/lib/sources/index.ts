import { nycDobSource } from "./nyc-dob";
import { westchesterSource } from "./westchester";
import { nassauSource } from "./nassau";
import { suffolkSource } from "./suffolk";
import { bergenSource } from "./bergen";
import { hudsonSource } from "./hudson";
import { essexNjSource } from "./essex-nj";
import { passaicSource } from "./passaic";
import { unionNjSource } from "./union-nj";
import { middlesexNjSource } from "./middlesex-nj";
import { morrisSource } from "./morris";
import { monmouthSource } from "./monmouth";
import { somersetSource } from "./somerset";
import { rocklandSource } from "./rockland";
import { putnamSource } from "./putnam";
import { orangeNySource } from "./orange-ny";
import { fairfieldCtSource } from "./fairfield-ct";
import { chicagoSource } from "./chicago";
import { losAngelesSource } from "./los-angeles";
import { sanFranciscoSource } from "./san-francisco";
import { bostonSource } from "./boston";
import { seattleSource } from "./seattle";
import { fortWorthSource } from "./fort-worth";
import { miamiDadeSource } from "./miami-dade";
import { austinSource } from "./austin";
import { vancouverSource } from "./vancouver";
import { philadelphiaSource } from "./philadelphia";
import { newOrleansSource } from "./new-orleans";
import { portlandSource } from "./portland";
import { washingtonDcSource } from "./washington-dc";
import { baltimoreSource } from "./baltimore";
import { durhamSource } from "./durham";
import { raleighSource } from "./raleigh";
import { charlotteSource } from "./charlotte";
import { nashvilleSource } from "./nashville";
import { orlandoSource } from "./orlando";
import { tampaSource } from "./tampa";
import { memphisSource } from "./memphis";
import { pittsburghSource } from "./pittsburgh";
import type { DataSource, SourceRegionId } from "./types";

export type {
  DataSource,
  DataSourceMeta,
  SourceRegionId,
  SourceCoverageStatus,
} from "./types";

/** Registry of live + scaffold regional data sources. */
export const DATA_SOURCES: DataSource[] = [
  nycDobSource,
  chicagoSource,
  losAngelesSource,
  sanFranciscoSource,
  bostonSource,
  seattleSource,
  fortWorthSource,
  miamiDadeSource,
  austinSource,
  vancouverSource,
  philadelphiaSource,
  newOrleansSource,
  portlandSource,
  washingtonDcSource,
  baltimoreSource,
  durhamSource,
  raleighSource,
  charlotteSource,
  nashvilleSource,
  orlandoSource,
  tampaSource,
  memphisSource,
  pittsburghSource,
  westchesterSource,
  nassauSource,
  suffolkSource,
  bergenSource,
  hudsonSource,
  essexNjSource,
  passaicSource,
  unionNjSource,
  middlesexNjSource,
  morrisSource,
  monmouthSource,
  somersetSource,
  rocklandSource,
  putnamSource,
  orangeNySource,
  fairfieldCtSource,
];

export function getDataSource(id: SourceRegionId): DataSource | undefined {
  return DATA_SOURCES.find((s) => s.meta.id === id);
}

export function listCoverage() {
  return DATA_SOURCES.map((s) => s.meta);
}
