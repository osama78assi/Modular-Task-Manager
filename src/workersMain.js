import { parentPort } from "worker_threads";

// Cache for dynamically imported modules - store the actual module, not just the path
const moduleCache = new Map();

/**
 * Worker thread entry point.
 * Listens for { taskId, title, modulePath } messages from the main thread.
 * Dynamically imports the module, retrieves the task, executes it, and sends back the result.
 */
parentPort.on("message", async ({ taskId, title, modulePath, payload }) => {
    try {
        // Lazy-load the module if not already cached
        if (!moduleCache.has(modulePath)) {
            const module = await import(modulePath);
            moduleCache.set(modulePath, module);
        }

        // Get the cached module
        const module = moduleCache.get(modulePath);
        const registry = module.default;

        // Get the registered task
        const task = registry.get(title);

        // Execute the main run function
        const result = await task.main(payload);

        // Call onSuccess if provided
        if (task.onSuccess) {
            await task.onSuccess(result);
        }

        // Send success result back to main thread
        parentPort.postMessage({ taskId, result });
    } catch (error) {
        try {
            // Get the cached module for onFailure
            const module = moduleCache.get(modulePath);
            const registry = module.default;
            const task = registry.get(title);

            // Call onFailure if provided
            if (task.onFailure) {
                await task.onFailure(error);
            }
        } catch (callbackError) {
            console.error("Error in onFailure callback:", callbackError);
        }

        // Send error back to main thread
        parentPort.postMessage({
            taskId,
            error: error.message || String(error),
        });
    }
});
