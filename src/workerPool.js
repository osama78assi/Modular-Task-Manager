import { Worker } from "worker_threads";
import os from "os";
import { v4 as genId } from "uuid";
import loggingService from "../utility/logging.js";

/**
 * A singleton worker pool that manages a fixed number of worker threads.
 * Tasks are queued and dispatched to free workers in FIFO order.
 * Workers receive { taskId, title, modulePath } and must reply with { taskId, result?, error? }.
 */
class WorkerPool {
    constructor() {
        this.workerScript = null;
        this.numWorkers = os.cpus().length;
        this.workers = [];
        this.freeWorkers = [];
        this.tasks = [];
        this.takenTasks = {};
    }

    /**
     * Initialize the pool with a worker script. Can only be called once.
     * @param {string} workerScript - Absolute path to the worker JS file.
     * @param {number} [numWorkers] - Override the default (cpu count) number of threads.
     */
    init(workerScript, numWorkers) {
        if (this.workerScript) {
            throw new Error("WorkerPool is already initialized");
        }

        this.workerScript = workerScript;
        if (numWorkers) this.numWorkers = numWorkers;

        this._initialize();
    }

    /** Spin up all worker threads. */
    _initialize() {
        for (let i = 0; i < this.numWorkers; i++) {
            this._createWorker();
        }
    }

    /** Create a single worker thread and wire up message / error / exit handlers. */
    _createWorker() {
        const worker = new Worker(this.workerScript);

        // track which task this worker is running
        worker.currentTaskId = null;

        // Add the to the worker + free workers
        this.workers.push(worker);
        this.freeWorkers.push(worker);

        worker.on("message", (metadata) => {
            // This is the data shape that must be sent from the workers to the main thread
            const { result, taskId, error } = metadata;

            // May never happen
            const task = this.takenTasks[taskId];
            if (!task) return;

            // In case error reject
            if (error) {
                task.reject(error);
            } else {
                task.resolve(result);
            }

            // Clear the memory
            delete this.takenTasks[taskId];

            // De-attach the linked task id
            worker.currentTaskId = null;

            this.freeWorkers.push(worker);
            this._processQueue();
        });

        // Unhandled exception — fires before the exit event.
        // Practically unreachable because workersMain.js wraps everything in
        // try-catch and always posts back via parentPort.postMessage, so every
        // application-level error is caught there. This would only fire for
        // truly fatal scenarios (script load failure, OOM, native crash).
        worker.on("error", (err) => {
            console.error(`Worker error:`, err);

            const taskId = worker.currentTaskId;

            if (taskId && this.takenTasks[taskId]) {
                const entry = this.takenTasks[taskId];

                loggingService.emit("worker-logs", {
                    taskTitle: entry.title,
                    error: err?.stack || err?.message || String(err),
                });

                // Call onFailure on the real Task instance if provided
                if (entry.task?.onFailure) {
                    try {
                        entry.task.onFailure(
                            "Something went wrong on the server",
                        );
                    } catch (cbErr) {
                        loggingService.emit("worker-logs", {
                            taskTitle: entry.title,
                            error: `onFailure callback error: ${cbErr?.stack || cbErr?.message || String(cbErr)}`,
                        });
                    }
                }

                entry.reject(err);
                delete this.takenTasks[taskId];
            }

            // When an error happen destroy the thread and recreate it
            this._removeWorker(worker);
            this._createWorker();
            this._processQueue();
        });

        // When the thread finishes or gets terminated.
        // If the error event already fired, it runs first and cleans up
        // takenTasks, so the check below will be false — this block then
        // only handles the worker teardown/recreation.
        // This path catches cases where exit fires with non-zero code
        // WITHOUT a prior error event (e.g. process.exit(1) in the worker,
        // or a fatal V8 error).
        worker.on("exit", (code) => {
            if (code !== 0) {
                console.error(`Worker exited with code ${code}`);

                const taskId = worker.currentTaskId;

                if (taskId && this.takenTasks[taskId]) {
                    const entry = this.takenTasks[taskId];
                    const exitError = new Error(
                        `Worker exited with code ${code}`,
                    );

                    loggingService.emit("worker-logs", {
                        taskTitle: entry.title,
                        error: exitError.message,
                    });

                    // Call onFailure on the real Task instance if provided
                    if (entry.task?.onFailure) {
                        try {
                            entry.task.onFailure(
                                "Something went wrong on the server",
                            );
                        } catch (cbErr) {
                            loggingService.emit("worker-logs", {
                                taskTitle: entry.title,
                                error: `onFailure callback error: ${cbErr?.stack || cbErr?.message || String(cbErr)}`,
                            });
                        }
                    }

                    entry.reject(exitError);
                    delete this.takenTasks[taskId];
                }

                this._removeWorker(worker);
                this._createWorker();
                this._processQueue();
            }
        });
    }

    /** Remove a worker from both lists and terminate it. */
    _removeWorker(worker) {
        // Remove and terminate
        this.workers = this.workers.filter((w) => w !== worker);
        this.freeWorkers = this.freeWorkers.filter((w) => w !== worker);

        worker?.terminate();
    }

    /** Dequeue the next task and assign it to a free worker if available. */
    _processQueue() {
        // In case there is more tasks and free workers
        if (this.tasks.length > 0 && this.freeWorkers.length > 0) {
            // Take the task
            const task = this.tasks.shift();

            // Attach it by the id
            this.takenTasks[task.__id] = task;

            // Get free worker
            const worker = this.freeWorkers.pop();

            // Save the id in the worker
            worker.currentTaskId = task.__id;

            // Send the task id, title, and the owning module path to the worker
            worker.postMessage({
                taskId: task.__id,
                title: task.title,
                modulePath: task.modulePath,
                payload: task.payload
            });
        }
    }

    /**
     * Queue a task for execution on the next available worker.
     * @param {import('./task.js').default} task - The Task instance to run.
     * @param {string} modulePath - Absolute path of the module that owns this task.
     * @param {Object} payload - Payload to send to the task main function
     * @returns {Promise} Resolves with the worker result or rejects on error.
     */
    runTask(task, modulePath, payload) {
        return new Promise((resolve, reject) => {
            const entry = {
                title: task.title,
                modulePath,
                resolve,
                reject,
                __id: genId(),
                task,
                payload,
            };
            this.tasks.push(entry);
            this._processQueue();
        });
    }

    /** Terminate all worker threads. */
    close() {
        for (const worker of this.workers) {
            worker.terminate();
        }
    }
}

// Singleton — one pool shared across the entire application
export default new WorkerPool();
