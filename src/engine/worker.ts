import { parseFen } from '../rules/fen';
import { search } from './search';

export interface SearchRequest {
  fen: string;
  depth: number;
}

// Searching here keeps the page responsive while the engine thinks.
self.onmessage = ({ data }: MessageEvent<SearchRequest>) => {
  self.postMessage(search(parseFen(data.fen), data.depth));
};
