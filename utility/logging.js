import EventEmitter from "events";
import { appendFile, mkdir, access, constants } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

class LoggingService extends EventEmitter {}

const loggingService = new LoggingService();

const __dirname = dirname(fileURLToPath(import.meta.url));
const logsDir = join(__dirname, "../logs");

/**
 * Ensures a log file exists before writing to it
 * @param {string} filePath - The path to the log file
 * @param {string} content - The content to write
 */
async function ensureLogFileAndWrite(filePath, content) {
    try {
        // Make sure the logs directory exists
        try {
            await access(logsDir, constants.F_OK);
        } catch (err) {
            // Directory doesn't exist, create it
            await mkdir(logsDir, { recursive: true });
        }

        // Write to the log file (appendFile will create it if it doesn't exist)
        await appendFile(filePath, content);
    } catch (err) {
        console.error(`Error writing to log file ${filePath}:`, err);
    }
}

loggingService.addListener("worker-logs", function ({ taskTitle, error }) {
    const logPath = join(logsDir, "worker_errors.log");
    const content = `${new Date()}\n\nTask: ${taskTitle || "unknown"}\nError:\n${error}\n\n---------------\n\n`;
    ensureLogFileAndWrite(logPath, content);
});

export default loggingService;
