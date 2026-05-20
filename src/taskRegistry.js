import Task from "./task.js";
import workerPool from "./workerPool.js";
import { getFilePath } from "../utility/nav.js";

/**
 * Manages a collection of Task instances and dispatches them to the shared WorkerPool.
 * Each registry is bound to the module that created it via its resolved file path.
 *
 * Usage:
 *   const registry = new TaskRegistry(import.meta.url);
 *   registry.register(new Task({ title: "myTask", main: () => { ... } }));
 *   await registry.dispatch("myTask");
 */
class TaskRegistry {
    /**
     * @param {string} importMetaUrl - The caller's import.meta.url, resolved to an absolute path.
     */
    constructor(importMetaUrl) {
        // Resolve and store the absolute path of the module that owns this registry
        this._modulePath = getFilePath(importMetaUrl);
        this._registry = new Map();
    }

    /**
     * Register a Task instance. Throws if not a Task or if the title is already taken.
     * @param {Task} task
     */
    register(task) {
        if (!(task instanceof Task)) {
            throw new Error("Only instances of Task can be registered");
        }

        if (this._registry.has(task.title)) {
            throw new Error(`Task "${task.title}" is already registered`);
        }

        this._registry.set(task.title, task);
    }

    /**
     * Retrieve a registered Task by its title.
     * @param {string} title
     * @returns {Task}
     */
    get(title) {
        if (!this._registry.has(title)) {
            throw new Error(`Task "${title}" is not registered`);
        }

        return this._registry.get(title);
    }

    /**
     * Dispatch a task to the worker pool by title.
     * Sends the task title and the owning module path so the worker knows where it came from.
     * @param {string} title
     * @param {Object} payload - Object to send data to your task's main function
     * @returns {Promise}
     */
    dispatch(title, payload) {
        const task = this.get(title);

        return workerPool.runTask(task, this._modulePath, payload);
    }
}

export default TaskRegistry;
