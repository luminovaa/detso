export interface ReactNativeUploadFile {
  uri: string;
  name: string;
  type: string;
}

const MIME_BY_EXT: Record<string, { ext: string; mime: string }> = {
  jpg: { ext: "jpg", mime: "image/jpeg" },
  jpeg: { ext: "jpg", mime: "image/jpeg" },
  png: { ext: "png", mime: "image/png" },
  gif: { ext: "gif", mime: "image/gif" },
};

/**
 * Appends a local image URI to FormData with a unique filename and backend-safe MIME type.
 */
export function appendFormDataFile(
  formData: FormData,
  field: string,
  uri: string,
  filenamePrefix: string,
): void {
  const cleanUri = uri.split("?")[0];
  const lastSegment = cleanUri.split("/").pop() || "";
  const rawExt = lastSegment.includes(".") ? lastSegment.split(".").pop()?.toLowerCase() || "" : "";
  const resolved = MIME_BY_EXT[rawExt] ?? { ext: "jpg", mime: "image/jpeg" };
  const uniqueSuffix = Math.random().toString(36).slice(2, 7);
  const filePart: ReactNativeUploadFile = {
    uri,
    name: `${filenamePrefix}-${Date.now()}-${uniqueSuffix}.${resolved.ext}`,
    type: resolved.mime,
  };
  formData.append(field, filePart as unknown as Blob);
}

/**
 * Appends multiple local image URIs to FormData under the given field name.
 */
export function appendFormDataFiles(
  formData: FormData,
  field: string,
  uris: string[],
  filenamePrefix: string,
): void {
  uris.forEach((uri, index) => {
    appendFormDataFile(formData, field, uri, `${filenamePrefix}-${index + 1}`);
  });
}
