// In-memory stub replacing @vercel/blob for local/AI Studio runtime.
// Stored blobs are lost on container restart.

type StoredBlob = {
  data: Uint8Array;
  contentType: string;
  size: number;
  pathname: string;
  uploadedAt: Date;
};

const blobStore = new Map<string, StoredBlob>();

export async function put(
  pathname: string,
  body: File | Blob | ArrayBuffer | Uint8Array | string,
  options?: { access?: string; addRandomSuffix?: boolean; contentType?: string }
): Promise<{ url: string; pathname: string; contentType: string; contentDisposition: string }> {
  let bytes: Uint8Array;
  let inferredType = options?.contentType || "application/octet-stream";

  if (typeof body === "string") {
    bytes = new TextEncoder().encode(body);
  } else if (body instanceof Uint8Array) {
    bytes = body;
  } else if (body instanceof ArrayBuffer) {
    bytes = new Uint8Array(body);
  } else {
    const buffer = await body.arrayBuffer();
    bytes = new Uint8Array(buffer);
    if (!options?.contentType && body.type) {
      inferredType = body.type;
    }
  }

  blobStore.set(pathname, {
    data: bytes,
    contentType: inferredType,
    size: bytes.byteLength,
    pathname,
    uploadedAt: new Date(),
  });

  return {
    url: pathname,
    pathname,
    contentType: inferredType,
    contentDisposition: `inline; filename="${pathname.split("/").pop() || "file"}"`,
  };
}

export async function get(
  pathname: string,
  _options?: { access?: string }
): Promise<{
  statusCode: 200;
  stream: ReadableStream<Uint8Array>;
  blob: { pathname: string; contentType: string; size: number; uploadedAt: Date };
} | null> {
  const entry = blobStore.get(pathname);
  if (!entry) return null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(entry.data);
      controller.close();
    },
  });

  return {
    statusCode: 200,
    stream,
    blob: {
      pathname: entry.pathname,
      contentType: entry.contentType,
      size: entry.size,
      uploadedAt: entry.uploadedAt,
    },
  };
}

export async function del(urlOrPathname: string | string[]): Promise<void> {
  const targets = Array.isArray(urlOrPathname) ? urlOrPathname : [urlOrPathname];
  for (const key of targets) {
    blobStore.delete(key);
  }
}
