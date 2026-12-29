import rawDataset from '@/data/generated/dataset.json';
import { WakachiApp } from '@/components/WakachiApp';
import type { WakachiDataset } from '@/types/phrase';

const dataset = rawDataset as WakachiDataset;

export default function HomePage() {
  return <WakachiApp dataset={dataset} />;
}
