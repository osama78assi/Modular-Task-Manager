import { fileURLToPath } from "url";
import { dirname } from "path";

/**
 * Pass your import.meta.url and get the absoulte path to your file, pretty much like __filename
 * @param {string} url
 * @returns
 */
export function getFilePath(url) {
    return fileURLToPath(url);
}

/**
 * Pass your import.meta.url and get the absoulte path to your directory, pretty much like __dir
 * @param {string} url
 * @returns
 */
export function getDirPath(url) {
    return dirname(fileURLToPath(url));
}
