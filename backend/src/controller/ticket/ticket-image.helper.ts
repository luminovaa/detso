import { generateFullUrl } from '../../utils/generate-full-url';

interface HistoryImageSource {
  image?: string | null;
  images?: { image_url: string }[] | null;
}

/**
 * Collects unique relative storage paths from both multi-image relations and legacy single image column.
 */
export const collectHistoryImagePaths = (history: HistoryImageSource): string[] => {
  const paths: string[] = [];
  if (Array.isArray(history.images) && history.images.length > 0) {
    for (const img of history.images) {
      if (img?.image_url && !paths.includes(img.image_url)) {
        paths.push(img.image_url);
      }
    }
  }
  if (history.image && !paths.includes(history.image)) {
    paths.push(history.image);
  }
  return paths;
};

/**
 * Formats ticket history photo fields into backwards-compatible `image` + full `images` URL array.
 */
export const formatHistoryImages = (history: HistoryImageSource): {
  image: string | null;
  images: string[];
} => {
  const urls = collectHistoryImagePaths(history)
    .map((p) => generateFullUrl(p))
    .filter((url): url is string => Boolean(url));

  return {
    image: urls[0] ?? null,
    images: urls,
  };
};
