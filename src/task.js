import { v4 } from "uuid";

/**
 * Represents a single unit of work that can be registered and executed by the TaskRegistry.
 *
 * @param {string} title - Unique identifier for the task (required).
 * @param {(payload: any) => any | Promise<any>} main
 *   - The function that performs the work. Receives a payload argument and returns a value or a Promise.
 *
 * @param {(result: any) => void} [onSuccess]
 *   - Optional callback invoked when the task completes successfully.
 *     Receives the value returned (or resolved) from main.
 *
 * @param {(error: any) => void} [onFailure]
 *   - Optional callback invoked when the task fails.
 *     Receives the error thrown or rejected by main.
 */
class Task {
    constructor({ title, main, onSuccess, onFailure }) {
        if (!title || typeof title !== "string") {
            throw new Error("Task title is required and must be a string");
        }

        if (!main || typeof main !== "function") {
            throw new Error("Task main method is required and must be a function");
        }

        if (onSuccess && typeof onSuccess !== "function") {
            throw new Error("Task onSuccess must be a function");
        }

        if (onFailure && typeof onFailure !== "function") {
            throw new Error("Task onFailure must be a function");
        }

        // This will be helpful later if you want something related to your logic
        this._tId = v4()
        this.title = title;
        this.main = main;
        this.onSuccess = onSuccess || null;
        this.onFailure = onFailure || null;
    }
}

export default Task;
