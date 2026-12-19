/** Public surface of the files module: validated storage of uploads and short-lived links. */
export { filesRouter } from './files.routes';
export { storeUpload, createDownloadLink, removeFile, type StoredFile } from './files.service';
