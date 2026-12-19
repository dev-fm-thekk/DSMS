/** Public surface of the documents module. */
export { documentsRouter, learnerDocumentsRouter } from './documents.routes';
export { registerDocumentsOpenApi } from './documents.openapi';
export {
  addSystemDocument,
  getDocumentRequirements,
  hasDocumentOfType,
  registerDocumentsTimeline,
  maskNumber,
} from './documents.service';
