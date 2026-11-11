import type { AxesPageDocument } from "../types/document";
import { validateAxesDocument } from "../schema/validation";

export interface SerializedAxesPayload {
  document: AxesPageDocument;
}

export function serializeAxesDocument(rawDoc: AxesPageDocument): SerializedAxesPayload {
  const result = validateAxesDocument(rawDoc, { allowUnknownBlocks: true });
  if (!result.valid || !result.document) {
    throw new Error(`Invalid Axes document: ${result.errors.join("; ")}`);
  }

  return {
    document: {
      ...result.document,
      metadata: {
        ...result.document.metadata,
        updatedAt: new Date().toISOString(),
      },
    },
  };
}
